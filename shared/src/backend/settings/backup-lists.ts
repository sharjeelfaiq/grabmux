import { SYSTEM } from '@platform/system'
import { APP_NAME } from '@shared/app-info'
import { readBackup, type Backup } from './backup-file'
import type { FoundFile } from './pair-files'

/** A list has a few megabytes at most, and anybody can have made it. */
const MOST_BYTES = 32 * 1024 * 1024
const MOST_BYTES_TOGETHER = 2 * MOST_BYTES
const MOST_LISTS = 200
/** So many other files are tried if none has the name of a list. */
const MOST_OTHERS = 20

const LIST = new RegExp(`^${APP_NAME} (backup|copy)\\b.*\\.json$`, 'i')
/** The list of a PC, which is replaced with each backup. Those of a phone have a date. */
const OWN = `${APP_NAME} backup.json`

const NONE =
  SYSTEM === 'Windows'
    ? `There is no list from ${APP_NAME} in this folder. Choose the folder with the file ${OWN}. Nothing was changed.`
    : `The list is missing. Choose the files that begin with ${APP_NAME} backup and end with .json too.`
const UNREADABLE = 'The list of this backup could not be read. Nothing was changed.'

interface ReadLists {
  lists: Backup[]
  /** The places of those that could be read. */
  read: ReadonlySet<string>
  /** How many could not be read. */
  bad: number
  /** Why none could be read. */
  problem: string | null
}

/** The one that a PC replaces comes first, and then the newest of the others. */
const newestFirst = (a: string, b: string): number =>
  Number(b === OWN) - Number(a === OWN) || (a < b ? 1 : -1)

/** Reads all lists at the top of a backup. A damaged one does not hide the others. */
export async function readLists(
  files: readonly FoundFile[],
  readText: (index: number, most: number) => Promise<string>,
): Promise<ReadLists> {
  const texts = files.flatMap(({ place, bytes }, index) =>
    /^[^/]+\.json$/i.test(place) ? { place, bytes: bytes ?? 0, index } : [],
  )
  const named = texts.filter(({ place }) => LIST.test(place))
  const wanted = named.length > 0 ? named : texts.slice(0, MOST_OTHERS)
  wanted.sort((a, b) => newestFirst(a.place, b.place))

  const lists: Backup[] = []
  const read = new Set<string>()
  let together = 0
  let bad = Math.max(0, wanted.length - MOST_LISTS)
  let problem: string | null = null
  for (const { place, bytes, index } of wanted.slice(0, MOST_LISTS)) {
    const isSmall = bytes <= MOST_BYTES && together + bytes <= MOST_BYTES_TOGETHER
    if (isSmall) together += bytes
    const list = isSmall
      ? await readText(index, MOST_BYTES).then(readBackup, () => UNREADABLE)
      : UNREADABLE
    if (typeof list === 'string') {
      bad++
      problem ??= list
      continue
    }
    lists.push(list)
    read.add(place)
  }
  return { lists, read, bad, problem: lists.length > 0 ? null : named.length > 0 ? problem : NONE }
}

/** The name for the list of this PC. One that cannot be read is never replaced, because it may be a newer one. */
export function nameForList(files: readonly FoundFile[], read: ReadonlySet<string>): string {
  const there = new Map(files.map(({ place }) => [place.toLowerCase(), place]))
  for (let copy = 1; ; copy++) {
    const name = copy === 1 ? OWN : OWN.replace('.', ` (${copy}).`)
    const same = there.get(name.toLowerCase())
    if (same === undefined || read.has(same)) return name
  }
}
