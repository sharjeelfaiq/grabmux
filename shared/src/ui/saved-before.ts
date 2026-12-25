import type { QueueState } from '@shared/api'
import { countVideos } from '@shared/count-videos'
import { qualityName } from '@shared/quality'
import { checkVideoLink } from '@shared/video-link'
import { dateInSentence } from './date-text'
import { useHistoryStore, type SavedFile } from './history-store'
import { useQueueStore } from './queue-store'
import { useVideoStore } from './video-store'

type Known = Pick<ReturnType<typeof useHistoryStore.getState>, 'items' | 'remembered'>

/** The newest file of a video that is still there, or else the newest entry. */
function lastSaved(
  { items, remembered }: Known,
  videoId: string,
  withParts = false,
): SavedFile | undefined {
  const all: SavedFile[] = [...(items ?? []), ...remembered]
  const saved = all.filter((item) => item.videoId === videoId && (withParts || !item.quality.part))
  return saved.find(({ bytes }) => bytes !== null) ?? saved[0]
}

/** For a list. The name of the video decides, which has its site, and never the title. */
export const wasSaved = (videoId: string): boolean =>
  lastSaved(useHistoryStore.getState(), videoId) !== undefined

/** The names of all videos that were saved before. */
export function useSavedNames(): ReadonlySet<string> {
  const { items, remembered } = useHistoryStore()
  const whole = [...(items ?? []), ...remembered].filter(({ quality }) => !quality.part)
  return new Set(whole.map(({ videoId }) => videoId))
}

/** What a list says about one of its videos. */
export function useSavedMark(videoId: string): string | null {
  const saved = useHistoryStore((history) => lastSaved(history, videoId))
  if (!saved) return null
  return saved.bytes === null ? 'Saved before. The file was moved or deleted.' : 'Saved before'
}

export const STILL_KNOWN =
  'Grabmux still knows that you saved them, so that it can mark them. Settings can delete that too.'

/** For Settings: how many videos are known only by this memory. */
export function useMemory() {
  const { remembered, forgetRemembered, load, problem } = useHistoryStore()
  const count = remembered.length
  return {
    note: `When you take a video out of the history, Grabmux still knows that you saved it and marks it when you see it again. ${
      count === 0 ? 'No such video is known now.' : `Known now: ${countVideos(count)}.`
    } The history and your files stay as they are.`,
    isEmpty: count === 0,
    forget: forgetRemembered,
    load,
    problem,
  }
}

function queueText(queue: QueueState | null, videoId: string): string | null {
  const found = queue?.items.filter((item) => item.videoId === videoId) ?? []
  if (found.some(({ state }) => state === 'running')) return 'This video is being saved now.'
  return found.some(({ state }) => state === 'waiting')
    ? 'This video is already in the queue.'
    : null
}

/** What Grabmux has done before with the video on the page. */
export function useSavedBefore() {
  const { link, state } = useVideoStore()
  const history = useHistoryStore()
  const queue = useQueueStore((store) => store.queue)
  const check = checkVideoLink(link)
  const videoId = state.status === 'ready' ? state.video.id : check.ok ? check.id : undefined
  if (!videoId) return { videoId, saved: undefined, text: null, inQueue: null }
  const saved = lastSaved(history, videoId) ?? lastSaved(history, videoId, true)
  const text =
    saved &&
    `You saved ${saved.quality.part ? 'a part of ' : ''}this video ${dateInSentence(saved.finishedAt)}: ${qualityName(saved.quality)}.${
      saved.bytes === null ? ' That file was moved, renamed or deleted.' : ''
    }`
  return { videoId, saved, text: text ?? null, inQueue: queueText(queue, videoId) }
}

/** Several pasted links, and which of them go to the queue. */
export function useLinksToAdd(links: readonly string[]) {
  const { leavesOutSaved: isLeftOut, leaveOutSaved: leaveOut } = useVideoStore()
  const history = useHistoryStore()
  const isNew = (link: string) => {
    const check = checkVideoLink(link)
    return !check.ok || !lastSaved(history, check.id)
  }
  const unsaved = links.filter(isNew)
  const count = links.length - unsaved.length
  return {
    links: isLeftOut ? unsaved : [...links],
    /** Null when none of them was saved before. */
    text: count === 0 ? null : `Leave out ${countVideos(count)} that you saved before`,
    isLeftOut,
    leaveOut,
  }
}
