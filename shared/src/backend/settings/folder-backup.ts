import { savedBytes, freeBytesFor, takesLargeFiles } from '@platform/saving'
import { SYSTEM } from '@platform/system'
import type { BackupWorkState } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { errorText } from '@shared/backend/common/error-text'
import { keyOf, type HistoryStore } from '@shared/backend/database/history'
import { classifyFailure } from '@shared/backend/engines/classify-failure'
import { FAT_LIMIT } from '@shared/backend/files/folders'
import type { BackendOptions, BackupTarget } from '@shared/backend/options'
import { formatBytes } from '@shared/common/format-bytes'
import { shownTitle } from '@shared/facts/files/video-name'
import { entriesOf, joinLists, type JoinedEntry } from './backup-entries'
import { writeBackup, type Backup } from './backup-file'
import { nameForList, readLists } from './backup-lists'
import { pairUp } from './pair-files'

export type BackupOptions = Pick<
  BackendOptions,
  'settings' | 'history' | 'ownFolders' | 'programs' | 'backup'
>
export type Tell = (change: Partial<BackupWorkState>) => void

/** A folder with more is not one for a backup, and half a list would copy everything once more. */
export const MOST_FILES = 50_000

const NOTHING = 'There is nothing to back up yet. Save a video first.'
export const NOT_FOUND =
  'The backup folder was not found. Connect its drive, open Google Drive, or choose another folder.'
const IN_EACH_OTHER = 'This folder and the save folder lie in each other. Choose another one.'
const OF_APP = `This folder belongs to ${APP_NAME} itself, and a backup there would be deleted with it. Choose another one.`
const TOO_MANY = 'This folder has too many files. Choose an empty one.'
const NOT_WRITABLE = `${SYSTEM} does not let ${APP_NAME} save files in this folder. Choose another one.`

/** What is wrong with a folder for backups, or nothing. */
export async function folderProblem(
  { settings, ownFolders }: BackupOptions,
  { overlaps }: BackupTarget,
  folder: string,
): Promise<string | null> {
  if (await overlaps(folder, settings.get().saveFolder)) return IN_EACH_OTHER
  for (const own of ownFolders) if (await overlaps(folder, own)) return OF_APP
  return null
}

/** One file of the history, for all entries that have it. */
interface Copy {
  from: string
  title: string
  bytes: number
  /** Where it is in the backup, or where it goes. */
  place: string
}

/** One file of a list. */
interface Part {
  place: string
  bytes: number | undefined
  copy?: Copy
}

/**
 * Copies the list and all files that the backup does not have yet into a folder. Nothing in it is deleted or
 * replaced, except the list of this PC. Answers with what went wrong as a whole, or null.
 */
export async function backUp(
  options: BackupOptions,
  target: BackupTarget,
  folder: string,
  signal: AbortSignal,
  tell: Tell,
): Promise<string | null> {
  const { settings, history } = options
  if (history.count === 0) return NOTHING
  const wrong = await folderProblem(options, target, folder)
  if (wrong) return wrong
  if (!(await target.prepare(folder).catch(() => null))) return NOT_FOUND
  const found = await target.files(folder, MOST_FILES, signal)
  if (found.length > MOST_FILES) return TOO_MANY
  const { lists, read } = await readLists(found, (index, most) =>
    target.readText(folder, found[index]!.place, most),
  )
  const items = history.list()
  const own: Backup = {
    // The clock of another device can be ahead, but here the files of this one count.
    madeAt: Math.max(Date.now(), ...lists.map(({ madeAt }) => madeAt)),
    ...{ system: SYSTEM, settings: settings.get(), ...(await entriesOf(options)) },
    ...{ endedHints: settings.guide.ended, texts: [], descriptions: [] },
  }
  const joined = joinLists([own, ...lists])
  const { parts, copies, there, gone } = compare(items, joined.entries, own, found)

  const isLarge = ({ bytes }: Copy) => bytes > FAT_LIMIT
  const takesAll = !copies.some(isLarge) || (await takesLargeFiles(folder).catch(() => true))
  const fresh = takesAll ? copies : copies.filter((copy) => !isLarge(copy))
  let tooLarge = copies.length - fresh.length
  const total = fresh.reduce((sum, { bytes }) => sum + bytes, 0)
  tell({ all: fresh.length, total, there, gone, tooLarge })
  const free = await freeBytesFor(folder)
  if (free !== null && free < total) {
    return `Not enough space for the backup: the new files need about ${formatBytes(total)}, and ${formatBytes(free)} is free. Nothing was copied. Free some space there or choose another folder.`
  }

  const name = nameForList(found, read)
  /** Before the files too. If this PC is switched off meanwhile, the next backup and a restore know them by it. */
  const writeList = async () => {
    const { entries, remembered, collections } = joined
    const list = await writeBackup({
      ...{ ...own, madeAt: Date.now(), settings: settings.get(), remembered, collections },
      history: entries.map(({ video }, index) => withPlaces(video, parts[index]!)),
    })
    await target.writeList(folder, name, list)
  }
  if (signal.aborted) return null
  let copied = 0
  const so = () =>
    `${copied} of ${fresh.length} ${fresh.length === 1 ? 'file is' : 'files are'} copied.`
  const full = () =>
    `The drive of the backup folder is full. ${so()} Free some space there, then press Back up now to go on.`
  const vanished = () =>
    `The backup folder cannot be used any more. ${so()} Make it available, then press Back up now to go on.`
  const kindOf = (error: unknown) => classifyFailure(errorText(error))
  try {
    await writeList()
  } catch (error) {
    return kindOf(error) === 'disk-full' ? full() : NOT_WRITABLE
  }

  let problem: string | null = null
  let unread = 0
  let left = 0
  let bytes = 0
  for (const [done, copy] of fresh.entries()) {
    if (signal.aborted) break
    tell({ step: 'copying', title: copy.title, done, bytes })
    let moved = 0
    try {
      copy.place = await target.add(copy.from, folder, copy.place, signal, (piece) =>
        tell({ bytes: bytes + (moved += piece) }),
      )
      // It can have changed since its size was asked for, and a restore takes only one of the size in the list.
      copy.bytes = moved
      copied++
    } catch (error) {
      if (signal.aborted) break
      const kind = kindOf(error)
      if (kind === 'disk-full') problem = full()
      else if (!(await target.isThere(folder))) problem = vanished()
      else if (kind === 'file-too-large') tooLarge++
      else if ((await savedBytes(copy.from)) === null) left++
      else unread++
      if (problem) break
    }
    bytes += copy.bytes
    tell({ done: done + 1, bytes, copied, tooLarge, unread, gone: gone + left })
  }
  try {
    // Now with the places that the files really got.
    if (await target.isThere(folder)) await writeList()
  } catch (error) {
    problem ??= kindOf(error) === 'disk-full' ? full() : vanished()
  }
  return problem
}

/** Finds out what the backup has already. A renamed video is known by the place that an older list has for it. */
function compare(
  items: ReturnType<HistoryStore['list']>,
  entries: readonly JoinedEntry[],
  own: Backup,
  found: Parameters<typeof pairUp>[1],
) {
  const saved = new Map<string, (typeof items)[number]>()
  for (const [index, entry] of own.history.entries()) {
    const key = keyOf(entry)
    if (!saved.has(key)) saved.set(key, items[index]!)
  }
  const files = entries.flatMap(({ video, places }, entry) => {
    const item = saved.get(keyOf(video))
    return places.map((places, index) => {
      const { place, bytes } = (video.files ?? [video])[index]!
      const isHere = item !== undefined && bytes !== undefined
      return {
        ...{ entry, item, place, bytes, isHere },
        from: (item?.files ?? (item ? [item] : []))[index]?.file ?? '',
        // A file that was changed here is not the one that the backup has. The places of earlier lists come first,
        // because there it really is. Its place here can be the one of another file in the backup.
        places: isHere ? places.filter((one) => one.bytes === bytes).reverse() : places,
      }
    })
  })
  const pairs = pairUp(
    files.map(({ places }) => places),
    found,
  )
  const parts: Part[][] = entries.map(() => [])
  const copies = new Map<string, Copy>()
  const there = new Set<string>()
  const gone = new Set<string>()
  for (const [index, { entry, item, from, isHere, ...file }] of files.entries()) {
    const known = pairs[index]!.found[0]
    const part: Part = { place: file.place, bytes: file.bytes ?? file.places[0]?.bytes }
    parts[entry]!.push(part)
    if (known !== undefined) {
      part.place = found[known]!.place
      if (isHere) there.add(from)
    } else if (isHere && file.places.length > 0) {
      const title = shownTitle(item!)
      const copy = copies.get(from) ?? { from, title, bytes: file.bytes!, place: file.place }
      copies.set(from, copy)
      part.copy = copy
    } else if (item && !item.isCopied && file.places.length > 0) gone.add(from)
  }
  return { parts, copies: [...copies.values()], there: there.size, gone: gone.size }
}

function withPlaces(video: Backup['history'][number], parts: readonly Part[]) {
  const places = parts.map(({ copy, bytes, place }) => ({
    place: copy?.place ?? place,
    bytes: copy?.bytes ?? bytes,
  }))
  const files = video.files?.map(({ title }, index) => ({ title, ...places[index]! }))
  return { ...video, ...places[0], ...(files && { files }) }
}
