import './grabmux'
import type { KeptList } from '@shared/api'
import { isAboutDevice, isAboutSite, type Failure } from '@shared/failures'
import { create } from 'zustand'
import { chosenIn, createChoices, toChoices, type Choices } from './choices'
import { useHistoryStore } from './history-store'
import { useListStore } from './list-store'
import { useQueueStore } from './queue-store'
import { useVideoStore } from './video-store'

/** The quality is that of the list which is being changed. */
interface KeptStore extends Choices {
  lists: KeptList[]
  problem: string | null
  /** The list in which Grabmux looks for new videos now, and which of how many it is. */
  looking: { id: number; place: number; all: number } | null
  /** Why the look ended before its end. */
  failure: Failure | null
  /** Lists that could not be read while others could. */
  notRead: ReadonlySet<number>
  load: () => Promise<void>
  /** Keeps the list that is open, with the quality that is chosen there. */
  keep: () => Promise<void>
  /** Asks the site for new videos of these lists, one after the other. Without names, of all. */
  look: (ids?: number[]) => Promise<void>
  /** Goes on where a failure ended the look. */
  lookOn: () => Promise<void>
  stop: () => void
  /** Does not show the new videos of the open list again. */
  skip: (id: number) => Promise<void>
  /** The list whose quality and folder are being changed. */
  changing: KeptList | null
  folder: string
  nameFolder: (folder: string) => void
  change: (list: KeptList | null) => void
  saveChange: () => Promise<void>
  remove: (id: number) => Promise<void>
}

/** Playlists and channels that the user keeps, to get their new videos later. */
export const useKeptStore = create<KeptStore>((set, get) => {
  let isStopped = false
  /** Those that a failure left out. */
  let rest: number[] = []

  const update = async (ask: () => Promise<KeptList[]>): Promise<boolean> => {
    try {
      set({ lists: await ask(), problem: null })
      return true
    } catch {
      set({ problem: 'Your lists could not be changed. Close Grabmux, open it and try again.' })
      return false
    }
  }

  const look = async (ids: number[]) => {
    if (get().looking || ids.length === 0) return
    isStopped = false
    rest = []
    set({ failure: null, problem: null, notRead: new Set() })
    for (const [index, id] of ids.entries()) {
      set({ looking: { id, place: index + 1, all: ids.length } })
      const reply = await grabmux
        .lookForNew({ id })
        .catch(() => ({ lists: get().lists, failure: { kind: 'unknown', log: null } as const }))
      set({ lists: reply.lists })
      if (isStopped) break
      const { failure } = reply
      if (!failure) continue
      if (ids.length === 1 || isAboutSite(failure.kind) || isAboutDevice(failure.kind)) {
        rest = ids.slice(index)
        set({ failure })
        break
      }
      set({ notRead: new Set([...get().notRead, id]) })
    }
    set({ looking: null })
  }

  return {
    ...createChoices(set, get),
    lists: [],
    problem: null,
    looking: null,
    failure: null,
    notRead: new Set(),
    load: async () => {
      // An offer beside the videos, so a failure is not worth a message.
      const lists = await grabmux.getKeptLists().catch(() => null)
      if (lists) set({ lists })
    },
    keep: async () => {
      const list = useListStore.getState()
      const { quality } = chosenIn(list)
      await update(() => grabmux.keepList({ link: list.link, quality }))
    },
    look: (ids) => look(ids ?? get().lists.map(({ id }) => id)),
    lookOn: () => look(rest),
    stop: () => {
      isStopped = true
      void grabmux.stopLooking().catch(() => undefined)
    },
    skip: async (id) => {
      if (await update(() => grabmux.skipNew({ id }))) useVideoStore.getState().changeLink('', true)
    },
    changing: null,
    folder: '',
    nameFolder: (folder) => set({ folder }),
    change: (list) =>
      set({
        changing: list,
        problem: null,
        ...(list && { folder: list.folder, ...toChoices(list) }),
      }),
    saveChange: async () => {
      const { changing, folder } = get()
      if (!changing || folder.trim() === '') return
      const { quality } = chosenIn(get())
      const { id } = changing
      const isSaved = await update(() => grabmux.changeKeptList({ id, quality, folder }))
      if (isSaved) set({ changing: null })
    },
    remove: async (id) => {
      if (await update(() => grabmux.removeKeptList({ id }))) set({ changing: null })
    },
  }
})

// Videos that were saved or went to the queue are not new any more.
const reload = () => {
  if (useKeptStore.getState().lists.length > 0) void useKeptStore.getState().load()
}
useQueueStore.subscribe(({ added }, before) => {
  if (added && added !== before.added) reload()
})
useHistoryStore.subscribe(({ items }, before) => {
  if (items?.length !== before.items?.length) reload()
})
