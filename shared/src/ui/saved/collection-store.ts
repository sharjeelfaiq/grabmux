import '@shared/ui/common/grabmux'
import {
  COLLECTION_NAME_LENGTH,
  FAVOURITES,
  MOST_COLLECTIONS,
  type Collection,
  type CollectionChange,
  type HistoryList,
} from '@shared/api'
import { countVideos } from '@shared/common/count-videos'
import { textHas } from '@shared/facts/search/find-words'
import { create } from 'zustand'
import { useHistoryStore } from './history-store'
import type { SavedVideo } from './history-view'

/** What is open: the collections of some videos, all collections, or one of them. */
type Shown = { step: 'videos'; items: HistoryList } | { step: 'all' } | { step: 'one'; id: number }

interface CollectionStore {
  /** Those of the user. The favourites are always there too. */
  list: Collection[]
  problem: string | null
  load: () => Promise<void>
  shown: Shown | null
  /** The name for a new one, or for the one that is open. */
  name: string
  /** Which videos are in the one that is open, before the user has saved that. */
  chosen: ReadonlySet<number>
  /** Only videos with these words are listed there. */
  words: string
  showFor: (items: HistoryList) => void
  showCollections: () => void
  showOne: (id: number) => void
  closeCollections: () => void
  type: (change: { name?: string; words?: string }) => void
  /** Puts a video in, or takes it out again. */
  toggle: (videoId: number) => void
  /** Makes one with the name that was typed. */
  make: () => Promise<void>
  move: (by: -1 | 1) => Promise<void>
  removeCollection: () => Promise<void>
  saveCollection: () => Promise<void>
}

export const COLLECTIONS = 'Collections'
export const COLLECTIONS_NOTE =
  'A collection is a list in Grabmux. The files stay where they are, and a video can be in several.'
export const REMOVE_COLLECTION_NOTE = 'Only the collection goes away. Its videos and files stay.'

const NAME_TAKEN = 'You have a collection with this name already.'
const FAILED = 'The collections could not be changed. Close Grabmux, open it and try again.'
const plain = (name: string) => name.trim().toLocaleLowerCase()
const isIn = (item: SavedVideo, id: number) => item.collections?.includes(id) === true
const isNamed = (name: string) => (one: Collection) => plain(one.name) === plain(name)

/** The favourites first. Someone can have a collection of their own with that name. */
const withFavourites = (list: readonly Collection[]): Collection[] => [
  list.some(isNamed(FAVOURITES.name))
    ? { ...FAVOURITES, name: `${FAVOURITES.name} (heart)` }
    : FAVOURITES,
  ...list,
]

export const useCollectionStore = create<CollectionStore>((set, get) => {
  /** Answers whether it worked. */
  const change = async (wish: CollectionChange): Promise<boolean> => {
    try {
      set({ list: await grabmux.changeCollections(wish), problem: null })
    } catch {
      set({ problem: FAILED })
      return false
    }
    await useHistoryStore.getState().load()
    return true
  }
  const withOne = async (run: (id: number) => Promise<void>) => {
    const { shown } = get()
    if (shown?.step === 'one') await run(shown.id)
  }
  const open = (shown: Shown | null) => set({ shown, name: '', words: '', problem: null })

  return {
    list: [],
    problem: null,
    load: async () => {
      // An extra beside the videos, so a failure is not worth a message.
      const list = await grabmux.getCollections().catch(() => null)
      if (list) set({ list })
    },
    shown: null,
    name: '',
    chosen: new Set(),
    words: '',
    showFor: (items) => open({ step: 'videos', items }),
    showCollections: () => open({ step: 'all' }),
    showOne: (id) => {
      const { items } = useHistoryStore.getState()
      const chosen = new Set(items?.flatMap((item) => (isIn(item, id) ? item.id : [])))
      open({ step: 'one', id })
      set({ chosen, name: withFavourites(get().list).find((one) => one.id === id)?.name ?? '' })
    },
    closeCollections: () => open(null),
    type: (change) => set({ ...change, problem: null }),
    toggle: (videoId) => {
      const chosen = new Set(get().chosen)
      if (!chosen.delete(videoId)) chosen.add(videoId)
      set({ chosen })
    },
    make: async () => {
      const { name, shown } = get()
      if (name.trim() === '' || !shown) return
      if (!get().list.some(isNamed(name)) && isNamed(name)(FAVOURITES)) {
        return set({ problem: NAME_TAKEN })
      }
      const videos = shown.step === 'videos' ? shown.items.map((item) => item.id) : []
      if (!(await change({ do: 'add', name, videos })) || get().shown !== shown) return
      set({ name: '' })
      // The next thing is to choose what is in it.
      const made = get().list.find(isNamed(name))
      if (made && shown.step === 'all') get().showOne(made.id)
    },
    move: (by) => withOne(async (id) => void (await change({ do: 'move', id, by }))),
    removeCollection: () =>
      withOne(async (id) => {
        if (!(await change({ do: 'remove', id }))) return
        const { view, changeView } = useHistoryStore.getState()
        if (view.collection === id) changeView({ collection: null })
        open(get().list.length > 0 ? { step: 'all' } : null)
      }),
    saveCollection: () =>
      withOne(async (id) => {
        const { name, chosen, list } = get()
        const items = useHistoryStore.getState().items ?? []
        const add = items.flatMap((item) => (chosen.has(item.id) && !isIn(item, id) ? item.id : []))
        const takeOut = items.flatMap((item) =>
          !chosen.has(item.id) && isIn(item, id) ? item.id : [],
        )
        const isRenamed = list.some((one) => one.id === id && one.name !== name.trim())
        if (isRenamed && !(await change({ do: 'rename', id, name }))) return
        if (add.length + takeOut.length > 0 && !(await change({ do: 'put', id, add, takeOut }))) {
          return
        }
        open(null)
      }),
  }
})

// They come and go with the saved videos, also when a copy of another device was added.
useHistoryStore.subscribe(({ items }, before) => {
  if (items && items !== before.items) void useCollectionStore.getState().load()
})

/** Puts videos into a collection, or takes them out. Answers with a problem or null. */
export async function put(
  videos: readonly number[],
  id: number,
  isWanted: boolean,
): Promise<string | null> {
  const [add, takeOut] = isWanted ? [[...videos], []] : [[], [...videos]]
  const wanted = new Set(videos)
  // Seen at once, because the answer can take a moment with many files.
  const changed = (item: SavedVideo): SavedVideo => {
    const others = item.collections?.filter((one) => one !== id) ?? []
    return { ...item, collections: isWanted ? [...others, id] : others }
  }
  useHistoryStore.setState(({ items }) => ({
    items: items && items.map((one) => (wanted.has(one.id) ? changed(one) : one)),
  }))
  try {
    await grabmux.changeCollections({ do: 'put', id, add, takeOut })
    await useHistoryStore.getState().load()
    return null
  } catch {
    await useHistoryStore.getState().load()
    return FAILED
  }
}

/** The line above the saved videos. Null before there is a collection or a favourite. */
export function useCollectionLine() {
  const { list: own, showCollections } = useCollectionStore()
  const { items, view, changeView } = useHistoryStore()
  // The last one can be taken out while they are open.
  const hasFavourites =
    view.collection === FAVOURITES.id || items?.some((item) => isIn(item, FAVOURITES.id))
  const list = withFavourites(own).slice(hasFavourites ? 0 : 1)
  if (list.length === 0) return null
  return {
    choices: [
      { value: 'all', label: 'Everything' },
      ...list.map(({ id, name }) => ({ value: `${id}`, label: name })),
    ],
    chosen: `${view.collection ?? 'all'}`,
    choose: (value: string) =>
      changeView({ collection: value === 'all' ? null : Number(value), place: 'all' }),
    edit: showCollections,
  }
}

const inIt = (items: readonly SavedVideo[], id: number) => items.filter((item) => isIn(item, id))

/** The collections with how many videos they have, and which of them have the videos that are open. */
export function useCollectionList() {
  const { list, name, shown, problem, type, make } = useCollectionStore()
  const items = useHistoryStore((state) => state.items) ?? []
  const asked = new Set(shown?.step === 'videos' ? shown.items.map(({ id }) => id) : [])
  const videos = items.filter(({ id }) => asked.has(id))
  return {
    /** What the panel is about. */
    subject: videos.length === 1 ? videos[0]!.title : countVideos(videos.length),
    rows: withFavourites(list).map((one) => {
      const already = inIt(videos, one.id).length
      const isChosen = videos.length > 0 && already === videos.length
      return {
        ...one,
        count:
          already > 0 && !isChosen
            ? `${already} of these ${videos.length}`
            : countVideos(inIt(items, one.id).length),
        isChosen,
        toggle: () => {
          if (videos.length === 0) return
          const ids = videos.map(({ id }) => id)
          void put(ids, one.id, !isChosen).then((problem) =>
            useCollectionStore.setState({ problem }),
          )
        },
      }
    }),
    name,
    nameLength: COLLECTION_NAME_LENGTH,
    typeName: (name: string) => type({ name }),
    /** Null when there is room for no more. */
    make: list.length < MOST_COLLECTIONS ? () => void make() : null,
    canMake: name.trim() !== '',
    full: `You have ${MOST_COLLECTIONS} collections. That is the most.`,
    problem,
    /** The problem is about the name, and not about the list. */
    isTaken: problem === NAME_TAKEN,
  }
}

/** One collection: its name, its place and its videos. */
export function useCollection(id: number) {
  const { name, chosen, words, problem, type, toggle, move, ...store } = useCollectionStore()
  const items = useHistoryStore((state) => state.items) ?? []
  const hasWords = textHas(words)
  const list = withFavourites(store.list)
  const place = list.findIndex((one) => one.id === id)
  const isFavourites = id === FAVOURITES.id
  const isTaken = list.some((one) => one.id !== id && isNamed(name)(one))
  return {
    title: list[place]?.name ?? '',
    /** They are always there, always first, and always have this name. */
    isFavourites,
    name,
    nameLength: COLLECTION_NAME_LENGTH,
    typeName: (name: string) => type({ name }),
    words,
    typeWords: (words: string) => type({ words }),
    videos: items.filter(({ title }) => hasWords(title)),
    hasVideos: items.length > 0,
    chosen,
    toggle,
    problem: isTaken ? NAME_TAKEN : problem,
    isTaken,
    canSave: name.trim() !== '' && !isTaken,
    save: () => void store.saveCollection(),
    size: `${countVideos(chosen.size)} chosen`,
    up: place > 1 ? () => void move(-1) : null,
    down: place < list.length - 1 ? () => void move(1) : null,
    remove: () => void store.removeCollection(),
  }
}
