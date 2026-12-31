import { mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import {
  checkSaveFolder,
  freeBytesFor,
  saveFolderExists,
  takesLargeFiles,
  workBase,
} from '@platform/saving'
import { SYSTEM } from '@platform/system'
import type { RestoreReply } from '@shared/api'
import { formatBytes } from '@shared/common/format-bytes'
import { FAT_LIMIT } from '@shared/backend/files/folders'
import type { BackupSource } from '@shared/backend/options'
import { addEntries, joinLists } from './backup-entries'
import { readLists } from './backup-lists'
import { MOST_FILES, type BackupOptions, type Tell } from './folder-backup'
import type { FoundFile } from './pair-files'
import { planRestore, type Plan } from './restore-plan'
import { RestoreRun } from './restore-run'

const DEVICE = SYSTEM === 'Windows' ? 'PC' : 'phone'
const TOO_MANY =
  'This folder has too many files. Choose the folder of the backup. Nothing was changed.'
const EMPTY = 'There is no saved video in this backup. Nothing was changed.'
const NOT_READ = 'The backup could not be read. Nothing was changed.'

interface Opened {
  plans: Plan[]
  remembered: ReturnType<typeof joinLists>['remembered']
  collections: string[]
}

/** Brings a backup back. Nothing here is deleted or replaced, and the settings stay as they are. */
export class Restore {
  /** On a phone, the user can choose the files of one backup in several steps. */
  private sources: BackupSource[] = []
  private opened: Opened | null = null

  constructor(private readonly options: BackupOptions) {}

  forget(): void {
    this.sources = []
    this.opened = null
  }

  /** Looks at a backup and changes nothing. */
  async open(more: boolean): Promise<RestoreReply> {
    let source: BackupSource | null | undefined
    try {
      source = await this.options.backup?.pickSource()
    } catch {
      return { status: 'refused', message: NOT_READ }
    }
    if (!source) return { status: 'closed' }
    this.opened = null
    this.sources = more ? [...this.sources, source] : [source]
    const { files } = this
    if (files.length > MOST_FILES) return { status: 'refused', message: TOO_MANY }
    const { lists, bad, problem } = await readLists(files, (index, most) => {
      const [from, place] = this.at(index)
      return from.readText(place, most)
    })
    if (problem !== null) return { status: 'refused', message: problem }
    const { entries, ...joined } = joinLists(lists)
    if (entries.length === 0) return { status: 'refused', message: EMPTY }
    const plans = await planRestore(this.options, entries, files)
    this.opened = { plans, ...joined }

    const newest = lists.reduce((one, other) => (other.madeAt > one.madeAt ? other : one))
    const ready = plans.filter(isReady)
    const missing = plans.filter((plan) => !plan.isHere && !isReady(plan))
    return {
      ...{ status: 'ok', madeAt: newest.madeAt, system: newest.system, badLists: bad },
      ...{ videos: plans.length, here: plans.filter(({ isHere }) => isHere).length },
      ...{ ready: ready.length, bytes: sumOf(sizesOf(ready, files)), missing: missing.length },
      listed: missing.filter(({ own }) => own).length,
      changed: plans.reduce((sum, { changed }) => sum + changed, 0),
    }
  }

  /** Copies one video after the other. Answers with what went wrong as a whole, or null. */
  async start(signal: AbortSignal, tell: Tell): Promise<string | null> {
    const { opened, files } = this
    this.opened = null
    if (!opened) return NOT_READ
    const { settings, ownFolders, programs } = this.options
    const { saveFolder } = settings.get()
    const ready = opened.plans.filter(isReady)
    const sizes = sizesOf(ready, files)
    const total = sumOf(sizes)
    const missing = opened.plans.filter((plan) => !plan.isHere && !isReady(plan)).length
    tell({ all: ready.length, total, missing })
    const problem = await roomProblem(saveFolder, sizes, total, ownFolders)
    if (problem) return problem
    const takesAll =
      Math.max(0, ...sizes.values()) <= FAT_LIMIT ||
      (await takesLargeFiles(saveFolder).catch(() => true))
    // The program that looks into the files. Without it nothing can be checked.
    const ffprobe = ready.length > 0 ? (await programs()).ffprobe.path : ''

    const { numbers } = await addEntries(
      this.options,
      { ...opened, history: opened.plans.map(({ entry }) => entry.video) },
      new Map(opened.plans.flatMap(({ entry, own }) => (own ? [[entry.video, own.id]] : []))),
    )
    if (ready.length === 0) return null
    const folder = join(workBase(saveFolder), '.grabmux-restored')
    const clean = () => rm(folder, { recursive: true, force: true, maxRetries: 5 })
    // Left behind if Grabmux ended in the middle.
    await clean()
    await mkdir(folder, { recursive: true })
    const from = { at: (index: number) => this.at(index), history: this.options.history }
    const run = new RestoreRun(from, { ffprobe, folder, saveFolder, takesAll }, signal, tell)
    try {
      return await run.bring(
        opened.plans.flatMap((plan, index) => (isReady(plan) ? { plan, id: numbers[index] } : [])),
      )
    } finally {
      await clean().catch(() => undefined)
    }
  }

  private get files(): FoundFile[] {
    return this.sources.flatMap(({ files }) => files)
  }

  /** The files of all sources are counted together. */
  private at(index: number): [BackupSource, number] {
    let rest = index
    for (const source of this.sources) {
      if (rest < source.files.length) return [source, rest]
      rest -= source.files.length
    }
    throw new Error('There is no such file in the backup')
  }
}

const isReady = ({ wishes }: Plan): boolean => wishes.some(Boolean)

/** How large each file is that is copied. Two entries can have the same one. */
function sizesOf(plans: readonly Plan[], files: readonly FoundFile[]): Map<number, number> {
  const wishes = plans.flatMap(({ wishes }) => wishes.flatMap((wish) => wish ?? []))
  return new Map(
    wishes.map(({ found: [first = 0], sizes }) => [first, files[first]?.bytes ?? sizes[0] ?? 0]),
  )
}

const sumOf = (sizes: ReadonlyMap<number, number>): number =>
  [...sizes.values()].reduce((sum, size) => sum + size, 0)

async function roomProblem(
  saveFolder: string,
  sizes: ReadonlyMap<number, number>,
  total: number,
  ownFolders: readonly string[],
): Promise<string | null> {
  // Google Drive can have been started since the last look, and then the work is done elsewhere.
  await saveFolderExists(saveFolder)
  // Where a file is copied to its place and not only moved, there are two of it for a moment.
  const extra = workBase(saveFolder) === saveFolder ? 0 : Math.max(0, ...sizes.values())
  // Not with all of it, because a memory card has its own room.
  const check = await checkSaveFolder(saveFolder, 2 * extra, ownFolders)
  if (!check.ok && check.problem !== 'not-enough-space') return check.message
  const free = await freeBytesFor(saveFolder)
  // Then the drive on which Grabmux works first is the full one, and the message names it.
  if (free === null || free >= total + extra) return check.ok ? null : check.message
  return `Not enough space on this ${DEVICE}: the videos of the backup need about ${formatBytes(total + extra)}, and ${formatBytes(free)} is free. Nothing was copied. Free some space or choose another save folder.`
}
