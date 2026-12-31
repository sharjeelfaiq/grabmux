import { addressesOf, placeOf, savedSizes } from '@platform/saving'
import { FAVOURITES, MOST_COLLECTIONS } from '@shared/messages/collections'
import { keyOf } from '@shared/backend/database/history'
import type { BackendOptions } from '@shared/backend/options'
import { isSafeName, isSafePart } from '@shared/backend/send/safe-name'
import type { Backup } from './backup-file'
import { nameOf, type WantedFile } from './pair-files'

type EntryOptions = Pick<BackendOptions, 'settings' | 'history'>
type Entry = Backup['history'][number]
type EntryLists = Pick<Backup, 'history' | 'remembered' | 'collections'>

/** Folders and the name. */
const MOST_PARTS = 6

const filesOf = (entry: Entry): WantedFile[] => entry.files ?? [entry]

/** The history as it stands in a copy, in its order. No path of this device is in it. */
export async function entriesOf({ settings, history: list }: EntryOptions): Promise<EntryLists> {
  const { saveFolder } = settings.get()
  const collections = list.collections.list()
  const namesOf = (ids: number[]) =>
    collections.flatMap(({ id, name }) => (ids.includes(id) ? name : []))
  const items = list.list()
  const saved = items.flatMap((item) => [item, ...(item.files ?? [])])
  const files = [...new Set(saved.map(({ file }) => file))]
  const sizes = await savedSizes(files)
  const bytesOf = new Map(files.map((file, index) => [file, sizes[index]]))
  const about = (file: string) => ({
    // Whoever reads it takes no longer way, which a save folder at the top of a drive can have.
    place: placeOf(file, saveFolder).split('/').slice(-MOST_PARTS).join('/'),
    // It is not known for a file that is gone.
    bytes: bytesOf.get(file) || undefined,
  })
  const history = items.map(({ videoId, title, quality, finishedAt, ...item }) => ({
    ...{ videoId, title, quality, finishedAt, durationSeconds: item.durationSeconds },
    ...about(item.file),
    ...(item.files && {
      files: item.files.map(({ title, file }) => ({ title, ...about(file) })),
    }),
    ...(item.collections.length > 0 && { collections: namesOf(item.collections) }),
    ...(item.collections.includes(FAVOURITES.id) && { isFavourite: true as const }),
    cuts: item.cuts,
  }))
  const remembered = list
    .remembered()
    .map(({ file, ...video }) => ({ ...video, place: placeOf(file, saveFolder) }))
  return { history, remembered, collections: collections.map(({ name }) => name) }
}

/**
 * Adds what the history does not have yet, and sorts all of it into collections. An entry of "here" is in the history
 * under this number already, perhaps because the same video was saved again. Answers with the number of each entry.
 */
export async function addEntries(
  { settings, history }: EntryOptions,
  { history: entries, remembered, collections }: EntryLists,
  here: ReadonlyMap<Entry, number> = new Map(),
) {
  const fresh = history.newOnes(entries.filter((entry) => !here.has(entry)))
  const wanted = [...fresh.flatMap(filesOf), ...remembered]
  const { fileFor, isThere } = await look(wanted, settings.get().saveFolder)
  const videos = fresh.map(({ files: pieces, ...entry }) => {
    const files = pieces?.map((one) => ({ title: one.title, file: fileFor(one) }))
    return { ...entry, file: files?.[0]?.file ?? fileFor(entry), files }
  })
  const ids = history.addFromCopy(
    videos,
    remembered.map(({ place, ...video }) => ({ ...video, file: fileFor({ place }) })),
  )
  // Their time can be another one now, so they cannot be looked up by it.
  const added = new Map(fresh.map((entry, index) => [entry, ids[index]]))
  const numbers = history
    .numbersOf(entries)
    .map((number, index) => here.get(entries[index]!) ?? added.get(entries[index]!) ?? number)

  const those = (isWanted: (entry: Entry) => boolean | undefined) =>
    entries.flatMap((entry, index) => (isWanted(entry) ? (numbers[index] ?? []) : []))
  for (const name of collections) {
    const videos = those((entry) => entry.collections?.includes(name))
    history.collections.change({ do: 'add', name, videos })
  }
  history.collections.put(
    FAVOURITES.id,
    those(({ isFavourite }) => isFavourite),
  )
  const missing = fresh.filter((entry) => !filesOf(entry).some(isThere)).length
  return { added: fresh.length, missing, numbers }
}

/**
 * Anyone can have made the file, so nothing outside the save folder is looked for, and nothing but videos, sounds and
 * pictures. One that is missing gets the place where it would be. If a file of another size is there, it gets none.
 */
async function look(files: readonly WantedFile[], saveFolder: string) {
  const places = files.map(({ place }) => place).filter(isSafe)
  const wanted = [...new Set(places.flatMap((place) => [place, nameOf(place)]))]
  const addresses = await addressesOf(wanted, saveFolder)
  const sizes = await savedSizes(addresses)
  const there = new Map(
    wanted.map((place, index) => [
      place,
      { file: addresses[index] ?? '', size: sizes[index] ?? null },
    ]),
  )
  // The other device can have had it in a folder of its own.
  const found = ({ place, bytes }: WantedFile) =>
    [place, nameOf(place)]
      .flatMap((one) => there.get(one) ?? [])
      .find(({ size }) => size !== null && (bytes === undefined || size === bytes))
  return {
    fileFor: (wanted: WantedFile) => {
      const atPlace = there.get(wanted.place)
      return found(wanted)?.file ?? (atPlace?.size === null ? atPlace.file : '')
    },
    isThere: (wanted: WantedFile) => found(wanted) !== undefined,
  }
}

const isSafe = (place: string): boolean => {
  const parts = place.split('/')
  return parts.length <= MOST_PARTS && parts.every(isSafePart) && isSafeName(nameOf(place))
}

export interface JoinedEntry {
  /** As the newest list has it, with the collections of all. */
  video: Entry
  /** For each of its files, where it can be. Empty for one that is no video, sound or picture. */
  places: WantedFile[][]
}

/**
 * Makes one list of several from the same backup. A video that was renamed is in it once, with the place that each
 * list knows, because an earlier backup has its file under the earlier name.
 */
export function joinLists(
  lists: readonly Backup[],
): Omit<EntryLists, 'history'> & { entries: JoinedEntry[] } {
  const newestFirst = [...lists].sort((a, b) => b.madeAt - a.madeAt)
  const same = new Map<string, Entry[]>()
  for (const entry of newestFirst.flatMap(({ history }) => history)) {
    const key = keyOf(entry)
    const others = same.get(key)
    if (others) others.push(entry)
    else same.set(key, [entry])
  }
  const entries = [...same.values()].map((all) => {
    const newest = all[0]!
    const collections = [...new Set(all.flatMap((entry) => entry.collections ?? []))]
    const isFavourite = all.some((entry) => entry.isFavourite) ? (true as const) : undefined
    const files = filesOf(newest)
    // With another number of files, nobody knows which of them is which.
    const alike = all.map(filesOf).filter(({ length }) => length === files.length)
    return {
      video: { ...newest, collections, isFavourite },
      places: files.map((_, index) => placesOf(alike.map((one) => one[index]!))),
    }
  })
  // The newest one comes last and stays.
  const taken = [...newestFirst].reverse().flatMap((list) => list.remembered)
  const remembered = new Map(taken.map((video) => [keyOf(video), video]))
  const names = new Set(newestFirst.flatMap((list) => list.collections))
  return {
    entries,
    remembered: [...remembered.values()],
    collections: [...names].slice(0, MOST_COLLECTIONS),
  }
}

function placesOf(files: readonly WantedFile[]): WantedFile[] {
  const usable = files.filter(({ place }) => isSafe(place))
  // A list of an older version has no sizes, and neither has a device without the file. It is the same file, so it
  // has the size that another list knows.
  const known = usable.find(({ bytes }) => bytes !== undefined)?.bytes
  const places = usable.map(({ place, bytes = known }) => ({ place, bytes }))
  return [...new Map(places.map((one) => [`${one.bytes} ${one.place}`, one])).values()]
}
