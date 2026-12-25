import './grabmux'
import type { QueueState, Video } from '@shared/api'
import { canTryAgain } from '@shared/failures'
import { create } from 'zustand'
import { chosenIn, createChoices, toChoices, type Choices } from './choices'
import { useQueueStore } from './queue-store'

type Item = QueueState['items'][number]

interface ChangeStore extends Choices {
  /** What is being changed: one video, or all that wait. Null while nothing is. */
  target: { item: Item | null; video: Video | null } | null
  problem: string | null
  /** For one video of the queue, or without one for all that wait. */
  open: (item?: Item) => Promise<void>
  save: () => Promise<void>
  close: () => void
}

const IS_BEING_SAVED =
  'This video is being saved now, so it cannot be changed. Cancel it first, or save it again later.'

/** Not for those that are over. One that is being saved gets an explanation. */
export const canChange = ({ state, failure }: Item): boolean =>
  state === 'waiting' ||
  state === 'running' ||
  (state === 'failed' && canTryAgain(failure ?? 'unknown'))

/** Another quality or format for videos that are already in the queue. */
export const useChangeStore = create<ChangeStore>((set, get) => ({
  ...createChoices(set, get),
  target: null,
  problem: null,

  open: async (item) => {
    // Without the details, the general choices are offered.
    const video = item ? await grabmux.getQueuedVideo({ id: item.id }).catch(() => null) : null
    const [first] = useQueueStore.getState().queue?.items.filter(isWaiting) ?? []
    const like = item ?? first
    if (!like) return
    const problem = item?.state === 'running' ? IS_BEING_SAVED : null
    set({ ...toChoices(like), target: { item: item ?? null, video }, problem })
  },

  save: async () => {
    const { target } = get()
    if (!target) return
    const input = { id: target.item?.id ?? null, ...chosenIn(get()) }
    const reply = await grabmux.changeInQueue(input).catch(() => null)
    if (reply) useQueueStore.setState({ queue: reply.queue })
    if (reply?.isChanged) return get().close()
    set({ problem: reply ? IS_BEING_SAVED : 'The choice could not be saved. Try again.' })
  },

  close: () => set({ target: null, problem: null }),
}))

export const changeTitle = ({ item }: NonNullable<ChangeStore['target']>): string =>
  item ? `Change: ${item.title}` : 'Change all waiting videos'

export const CHANGE_NOTE =
  'If a video does not have this resolution or sound, Grabmux uses the nearest one that it has.'

const isWaiting = ({ state }: Item) => state === 'waiting'
