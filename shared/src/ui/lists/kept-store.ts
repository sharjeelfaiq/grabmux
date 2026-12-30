import '@shared/ui/common/grabmux'
import { FOLDER_LENGTH, type KeptList } from '@shared/api'
import { isAboutDevice, isAboutSite, type Failure } from '@shared/facts/problems/failures'
import type { FollowTimes } from '@shared/facts/lists/follow'
import { readListLink } from '@shared/facts/lists/list-link'
import { create } from 'zustand'
import { chosenIn, createChoices, toChoices, type Choices } from '@shared/ui/video/choices'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useListStore } from './list-store'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useVideoStore } from '@shared/ui/video/video-store'

/** The quality is that of the list which is being changed. */
interface KeptStore extends Choices {
  lists: KeptList[]
  problem: string | null
  /** The list in which Grabmux looks for new videos now, and which of how many it is. */
  looking: { id: number; place: number; all: number } | null
  /** The one in which Grabmux looks by itself now. */
  checking: number | null
  /** Why the look ended before its end. */
  failure: Failure | null
  /** Lists that could not be read while others could. */
  notRead: ReadonlySet<number>
  load: () => Promise<void>
  /** The link of the open list while the user chooses how to follow it. */
  following: string | null
  /** The link of a list that is still being read, and which the user wants to follow then. */
  wanted: string | null
  /** Opens this list, and asks how to follow it as soon as it is there. */
  openToFollow: (link: string) => void
  /** Starts with the quality that is chosen for the list, and saves nothing by itself. */
  begin: () => void
  leave: () => void
  /** Follows it as it was chosen. */
  followOpen: () => Promise<void>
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
  /** When the new videos of that list are saved by themselves, or null. */
  follow: FollowTimes | null
  chooseFollow: (change: Partial<FollowTimes> | null) => void
  /** Where its new videos are put, or null. */
  collection: number | null
  chooseCollection: (collection: number | null) => void
  change: (list: KeptList | null) => void
  saveChange: () => Promise<void>
  /** For a list whose new videos are saved by themselves. */
  pause: (id: number, isPaused: boolean) => Promise<void>
  remove: (id: number) => Promise<void>
}

/** When many people are at home, with the PC and the Wi-Fi on. */
const USUAL_TIMES: FollowTimes = { every: 'day', at: '18:00' }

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
    checking: null,
    failure: null,
    notRead: new Set(),
    load: async () => {
      // An offer beside the videos, so a failure is not worth a message.
      const lists = await grabmux.getKeptLists().catch(() => null)
      if (lists) set({ lists })
    },
    following: null,
    wanted: null,
    openToFollow: (link) => {
      useVideoStore.getState().changeLink(link, true)
      set({ wanted: link })
    },
    begin: () => {
      const list = useListStore.getState()
      set({
        following: list.link,
        problem: null,
        folder: list.facts?.title.slice(0, FOLDER_LENGTH) ?? '',
        follow: null,
        collection: null,
        ...toChoices(chosenIn(list)),
      })
    },
    leave: () => set({ following: null, problem: null }),
    followOpen: async () => {
      const { following: link, folder, follow, collection } = get()
      if (link === null || folder.trim() === '') return
      const { quality } = chosenIn(get())
      if (!(await update(() => grabmux.keepList({ link, quality })))) return
      const kept = get().lists.find((list) => list.link === link)
      const isUsual = !follow && collection === null && folder.trim() === kept?.folder
      if (kept && !isUsual) {
        const wish = { id: kept.id, quality, folder, follow, collection }
        if (!(await update(() => grabmux.changeKeptList(wish)))) return
      }
      set({ following: null })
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
    follow: null,
    chooseFollow: (change) =>
      set({ follow: change && { ...(get().follow ?? USUAL_TIMES), ...change } }),
    collection: null,
    chooseCollection: (collection) => set({ collection }),
    change: (list) =>
      set({
        changing: list,
        problem: null,
        ...(list && {
          folder: list.folder,
          collection: list.collection,
          follow: list.follow && { every: list.follow.every, at: list.follow.at },
          ...toChoices(list),
        }),
      }),
    saveChange: async () => {
      const { changing, folder, follow, collection } = get()
      if (!changing || folder.trim() === '') return
      const { quality } = chosenIn(get())
      const { id } = changing
      const wish = { id, quality, folder, follow, collection }
      const isSaved = await update(() => grabmux.changeKeptList(wish))
      if (isSaved) set({ changing: null })
    },
    pause: async (id, isPaused) =>
      void (await update(() => grabmux.pauseKeptList({ id, isPaused }))),
    remove: async (id) => {
      if (await update(() => grabmux.removeKeptList({ id }))) set({ changing: null })
    },
  }
})

/** A channel opens at one of its parts, like its Shorts. */
const isSameList = (link: string, wanted: string) =>
  link === wanted || (readListLink(link)?.id ?? link) === readListLink(wanted)?.id

// Another list, or none, is open now.
useListStore.subscribe(({ link, facts, entries }) => {
  const { following, wanted, begin, leave } = useKeptStore.getState()
  if (wanted !== null && isSameList(link, wanted) && facts && entries.length > 0) {
    useKeptStore.setState({ wanted: null })
    begin()
    return
  }
  if (following !== null && following !== link) leave()
})

// The user has closed it before it was read.
useVideoStore.subscribe(({ state }) => {
  if (state.status !== 'list' && useKeptStore.getState().wanted !== null) {
    useKeptStore.setState({ wanted: null })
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

// Grabmux looks for new videos by itself, too.
let seen = 0
useQueueStore.subscribe(({ queue }) => {
  const { follow } = queue ?? {}
  if (!follow || follow.changes === seen) return
  seen = follow.changes
  useKeptStore.setState({ checking: follow.checking })
  reload()
})
