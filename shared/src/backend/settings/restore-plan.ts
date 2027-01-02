import { addressesOf, placeOf, savedSizes } from '@platform/saving'
import { keyOf, type HistoryStore } from '@shared/backend/database/history'
import type { BackendOptions } from '@shared/backend/options'
import { isSafeName } from '@shared/backend/send/safe-name'
import type { JoinedEntry } from './backup-entries'
import { nameOf, pairUp, type FoundFile } from './pair-files'

type Saved = ReturnType<HistoryStore['list']>[number]

/** One file that is copied. */
export interface Wish {
  /** Where it goes, in the save folder. */
  place: string
  /** The files of the backup that can be it, the best one first. */
  found: number[]
  /** The sizes that it can have. None if no list says it. */
  sizes: number[]
}

/** What a restore does with one entry of the backup. */
export interface Plan {
  entry: JoinedEntry
  /** The entry of this device that gets the files, or has them already. */
  own?: Saved
  isHere: boolean
  /** For each file of the entry. Null for one that stays away or is here already. */
  wishes: (Wish | null)[]
  /** Files with the right name and another size. */
  changed: number
}

const filesOf = (video: Saved): string[] => (video.files ?? [video]).map(({ file }) => file)

/** Decides once, before anything is copied, what this device has already and which files it gets. */
export async function planRestore(
  { settings, history }: Pick<BackendOptions, 'settings' | 'history'>,
  entries: readonly JoinedEntry[],
  found: readonly FoundFile[],
): Promise<Plan[]> {
  const { saveFolder } = settings.get()
  const alike = history.alike(entries.map(({ video }) => video))
  const saved = [...new Set(history.list().flatMap(filesOf))]
  const sizes = await savedSizes(saved)
  const there = new Set(saved.filter((_, index) => sizes[index]))
  const isMissing = (file: string) => !there.has(file)

  /** All of its videos, sounds and pictures are there. Other files are never in a backup, so they do not count. */
  const isComplete = (own: Saved, { places }: JoinedEntry) => {
    const files = filesOf(own)
    const needed = files.filter((file, index) =>
      files.length === places.length
        ? places[index]!.length > 0
        : !(file && isText(placeOf(file, saveFolder))),
    )
    return needed.length > 0 && needed.every((file) => there.has(file))
  }

  const own = matchOwn(entries, alike, isComplete)
  const lies = await lieHere(entries, own, new Set(saved), saveFolder)
  const pairs = pairUp(
    entries.flatMap(({ places }) => places),
    found,
  )
  let next = 0
  return entries.map((entry, index) => {
    const files = entry.places.map((places) => ({ places, pair: pairs[next++]! }))
    const mine = own[index]
    const isHere = lies[index]! || (mine !== undefined && isComplete(mine, entry))
    // Without the same number of files, nobody knows which of them is which.
    const fits = mine === undefined || filesOf(mine).length === entry.places.length
    const wishes = files.map(({ places, pair }, file) => {
      const isWanted = !isHere && fits && pair.found.length > 0
      if (!isWanted || (mine && !isMissing(filesOf(mine)[file]!))) return null
      const sizes = places.flatMap(({ bytes }) => bytes ?? [])
      return { place: places[0]!.place, found: pair.found, sizes }
    })
    const changed = isHere ? 0 : files.filter(({ pair }) => pair.isChanged).length
    return { entry, ...(mine && { own: mine }), isHere, wishes, changed }
  })
}

const isText = (place: string): boolean => !isSafeName(nameOf(place))

/**
 * Finds the entry of this device for each entry of the backup. Each one stands for one, because two copies of a video
 * stay two. The same entry comes first, then one that is the same video and has its files, then one without them.
 */
function matchOwn(
  entries: readonly JoinedEntry[],
  alike: readonly Saved[][],
  isComplete: (own: Saved, entry: JoinedEntry) => boolean,
): (Saved | undefined)[] {
  const taken = new Set<number>()
  const own: (Saved | undefined)[] = entries.map(({ video }, index) => {
    const same = alike[index]!.find((one) => keyOf(one) === keyOf(video))
    if (same) taken.add(same.id)
    return same
  })
  const wishes = [
    (one: Saved, entry: JoinedEntry) => isComplete(one, entry),
    (one: Saved, { places }: JoinedEntry) => filesOf(one).length === places.length,
  ]
  for (const [round, isGood] of wishes.entries()) {
    for (const [index, entry] of entries.entries()) {
      const before = own[index]
      // The first round also looks for a video that was saved again after its first file was deleted.
      if (before && (round > 0 || isComplete(before, entry))) continue
      const other = alike[index]!.find((one) => !taken.has(one.id) && isGood(one, entry))
      if (!other) continue
      taken.add(other.id)
      own[index] = other
    }
  }
  return own
}

/**
 * Whether the files of an entry lie at their places without being in the list of this device. Nothing says that
 * Grabmux put them there, so the entry only points to them.
 */
async function lieHere(
  entries: readonly JoinedEntry[],
  own: readonly (Saved | undefined)[],
  known: ReadonlySet<string>,
  saveFolder: string,
): Promise<boolean[]> {
  const first = entries.map(({ places }) => places.flatMap((one) => one[0] ?? []))
  const places = first.flat().map(({ place }) => place)
  const addresses = await addressesOf(places, saveFolder)
  const sizes = await savedSizes(addresses)
  let next = 0
  return first.map((files, index) => {
    const isThere = files.map(({ bytes }) => {
      const place = next++
      return bytes !== undefined && sizes[place] === bytes && !known.has(addresses[place]!)
    })
    return !own[index] && files.length > 0 && isThere.every(Boolean)
  })
}
