import { existsSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, isAbsolute, join, parse, relative, resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { folderExists } from '@shared/backend/files/folders'
import type { DriveFolder, DriveKind } from '@shared/messages/settings'

// Finds out whether a folder belongs to Google Drive for Windows, which copies everything in it to the
// account. Google does not say how a program can know that, so this looks for what Drive leaves on the PC.
// Its own database would say more, but the keys of the account are in it too, so nobody reads it here.

const MY_DRIVE = 'My Drive'
/** Drive puts them into a folder of the PC that it copies. */
const WHILE_COPYING = ['.tmp.driveupload', '.tmp.drivedownload']
/** So long, a no counts. Drive can be started at any time. */
const ASK_AGAIN_MS = 5000
const SEARCH_MS = 2000
/** A network drive that is gone holds each question up, and Node asks Windows only four at once. */
const LANES = 2

/** Tests have folders that stand in for the two kinds of Drive. The packaged app ignores them. */
interface StandIn {
  /** In place of the usual folder on the PC. */
  folder?: string
  /** In place of the letter that Drive has for itself. */
  virtual?: string
}

let isInstalled = false
let workFolder = tmpdir()

export function prepareDrive(work: string, installed: boolean): void {
  workFolder = work
  isInstalled = installed
}

/** Where Grabmux works while the save folder is in Drive. */
export const workOnThisPc = (): string => workFolder

const standIn = (): StandIn =>
  isInstalled ? {} : (JSON.parse(process.env['GRABMUX_TEST_DRIVE'] ?? '{}') as StandIn)

/** True for the folder itself and for everything inside it. */
export function contains(outer: string, folder: string): boolean {
  const path = relative(outer.toLowerCase(), folder.toLowerCase())
  return !path.startsWith('..') && !isAbsolute(path)
}

function rootOf(folder: string): string {
  const { virtual } = standIn()
  return virtual && contains(virtual, folder) ? virtual : parse(resolve(folder)).root
}

export const isSameDrive = (one: string, other: string): boolean =>
  rootOf(one).toLowerCase() === rootOf(other).toLowerCase()

const usualFolder = () => standIn().folder ?? join(homedir(), MY_DRIVE)

/** The folder belongs to Drive if all of one line are there. */
function signsOf(folder: string): { kind: DriveKind; all: string[] }[] {
  const root = rootOf(folder)
  const above = [resolve(folder)]
  while (dirname(above.at(-1)!) !== above.at(-1)) above.push(dirname(above.at(-1)!))
  const program = standIn().folder ?? join(process.env['LOCALAPPDATA'] ?? '', 'Google', 'DriveFS')
  return [
    { kind: 'virtual', all: [join(root, '.shortcut-targets-by-id')] },
    { kind: 'virtual', all: [join(root, MY_DRIVE), join(root, 'Shared drives')] },
    ...above.flatMap((one) =>
      WHILE_COPYING.map((name) => ({ kind: 'folder' as const, all: [join(one, name)] })),
    ),
    ...(contains(usualFolder(), folder) ? [{ kind: 'folder' as const, all: [program] }] : []),
  ]
}

/** A yes counts until Grabmux ends. If Drive is closed during a download, nothing changes for it. */
const drives = new Map<string, DriveKind>()
/** Until when a no counts. */
const others = new Map<string, number>()

const known = (folder: string): DriveKind | undefined =>
  [...drives].find(([one]) => contains(one, folder))?.[1]

/** Whether Google Drive has the folder on this PC or on a letter of its own. Null if it is not in Drive. */
export async function driveOf(folder: string): Promise<DriveKind | null> {
  const before = known(folder)
  if (before) return before
  if (Date.now() < (others.get(folder) ?? 0)) return null
  // A drive that is not connected says nothing, and each question to one in the network can take long.
  if (!(await folderExists(rootOf(folder)))) {
    others.set(folder, 0)
    return null
  }
  const signs = signsOf(folder)
  const found = await Promise.all(signs.map(({ all }) => Promise.all(all.map(folderExists))))
  const kind = signs.find((_, index) => found[index]!.every(Boolean))?.kind ?? null
  if (kind) drives.set(folder, kind)
  else others.set(folder, (await folderExists(folder)) ? Date.now() + ASK_AGAIN_MS : 0)
  return kind
}

/** The same without waiting. It uses the last answer, and looks by itself only if there is none. */
export function driveNow(folder: string): DriveKind | null {
  const before = known(folder)
  if (before || others.has(folder)) return before ?? null
  const kind = signsOf(folder).find(({ all }) => all.every((one) => existsSync(one)))?.kind ?? null
  if (kind) drives.set(folder, kind)
  else others.set(folder, 0)
  return kind
}

/** Without a stand-in, a test and a development copy look at no drive of the PC. */
function usualPlaces(): string[] {
  const { folder, virtual } = standIn()
  if (!isInstalled) {
    return [folder, virtual && join(virtual, MY_DRIVE)].filter((one) => one !== undefined)
  }
  const letters = [...'CDEFGHIJKLMNOPQRSTUVWXYZ']
  return [usualFolder(), ...letters.map((letter) => join(`${letter}:\\`, MY_DRIVE))]
}

/** The search that still runs. Another one beside it would hold up more questions of Node. */
let search: { found: (DriveFolder | undefined)[]; all: Promise<unknown> } | undefined

function searchIn(places: string[], isThere: typeof folderExists): NonNullable<typeof search> {
  const found: (DriveFolder | undefined)[] = []
  let next = 0
  const look = async () => {
    while (next < places.length && found.length === 0) {
      const index = next++
      const folder = places[index]!
      const kind = (await isThere(folder)) ? await driveOf(folder) : null
      if (kind) found[index] = { folder, kind }
    }
  }
  const all = Promise.all(Array.from({ length: LANES }, look))
  return { found, all: all.finally(() => (search = undefined)) }
}

/** "My Drive" on this PC. The usual folder comes first, because files there need no letter. */
export async function findDrive(
  places = usualPlaces(),
  isThere = folderExists,
): Promise<DriveFolder | null> {
  const { found, all } = (search ??= searchIn(places, isThere))
  await Promise.race([all, wait(SEARCH_MS, undefined, { ref: false })])
  return found.find((one) => one !== undefined) ?? null
}
