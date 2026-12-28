import '@shared/ui/common/grabmux'
import type { QueueState, Video } from '@shared/api'
import { canTryAgain } from '@shared/facts/problems/failures'
import { create } from 'zustand'
import { choicesAgain, toGeneralChoices } from '@shared/ui/video/choices-again'
import {
  chosenIn,
  createChoices,
  toChoices,
  usualSubtitlesIn,
  type Choices,
} from '@shared/ui/video/choices'
import { hasNothing, isAlone } from '@shared/ui/video/extra-choices'
import { partsIn } from '@shared/ui/parts/part-choices'
import { splitIn } from '@shared/ui/parts/split-choices'
import { useQueueStore } from './queue-store'

type Item = QueueState['items'][number]
type Group = QueueState['groups'][number]

interface ChangeStore extends Choices {
  /** What is being changed: one video, a list, or all that wait. Null while nothing is. */
  target: { item: Item | null; group?: Group; video: Video | null } | null
  problem: string | null
  /** For one video of the queue, or without one for all that wait. */
  open: (item?: Item) => Promise<void>
  openGroup: (group: Group) => void
  save: () => Promise<void>
  close: () => void
}

const NOTHING_CHOSEN = 'Choose at least one file, or save the video too.'
const IS_BEING_SAVED =
  'This video is being saved now, so it cannot be changed. Cancel it first, or save it again later.'

/** Not for those that are over or are being saved. */
export const canChange = ({ state, failure }: Item): boolean =>
  state === 'waiting' || (state === 'failed' && canTryAgain(failure ?? 'unknown'))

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
    const choices = item
      ? video
        ? choicesAgain(item, video)
        : toChoices(item)
      : toGeneralChoices(like)
    set({ ...choices, target: { item: item ?? null, video }, problem: null })
  },

  openGroup: (group) => {
    const like = useQueueStore
      .getState()
      .queue?.items.find((item) => item.groupId === group.id && isWaiting(item))
    if (like)
      set({ ...toGeneralChoices(like), target: { item: null, group, video: null }, problem: null })
  },

  save: async () => {
    const { target } = get()
    if (!target) return
    const { video } = target
    const problem =
      ((isAlone(get(), video) && hasNothing(get()) && NOTHING_CHOSEN) ||
        partsIn(get(), video?.durationSeconds ?? null).problem) ??
      (video && splitIn(video, get())?.problem)
    if (problem) return set({ problem })
    const { item, group } = target
    const { isReplaced } = get()
    const choice = chosenIn(get(), video)
    // Without the details, the name of the video cannot be changed, and stays.
    if (item?.quality.name && !video) choice.quality.name = item.quality.name
    const input = {
      id: item?.id ?? null,
      ...(group && { groupId: group.id }),
      ...choice,
      // Without the details, only a preset can change them.
      ...(item && !video && !isReplaced && { subtitles: item.subtitles }),
      ...(!video && isReplaced && { subtitles: usualSubtitlesIn(choice) ?? undefined }),
      ...(!item && isReplaced && { replacesAll: true as const }),
    }
    const reply = await grabmux.changeInQueue(input).catch(() => null)
    if (reply) useQueueStore.setState({ queue: reply.queue })
    if (reply?.isChanged) return get().close()
    set({ problem: reply ? IS_BEING_SAVED : 'The choice could not be saved. Try again.' })
  },

  close: () => set({ target: null, problem: null }),
}))

export const changeTitle = ({ item, group }: NonNullable<ChangeStore['target']>): string => {
  const name = item?.title ?? group?.name
  return name === undefined ? 'Change all waiting videos' : `Change: ${name}`
}

export const CHANGE_NOTE =
  'If a video does not have this resolution or sound, Grabmux uses the nearest one that it has.'

const isWaiting = ({ state }: Item) => state === 'waiting'
