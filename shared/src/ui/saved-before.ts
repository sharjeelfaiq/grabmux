import type { HistoryList, QueueState } from '@shared/api'
import { countVideos } from '@shared/count-videos'
import { qualityName } from '@shared/quality'
import { checkVideoLink } from '@shared/video-link'
import { create } from 'zustand'
import { dateInSentence } from './date-text'
import { useHistoryStore } from './history-store'
import { useQueueStore } from './queue-store'
import { useVideoStore } from './video-store'

/** The newest file of a video that is still there, or else the newest entry. */
function lastSaved(items: HistoryList | null, videoId: string) {
  const saved = items?.filter((item) => item.videoId === videoId) ?? []
  return saved.find(({ isMissing }) => !isMissing) ?? saved[0]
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
  const items = useHistoryStore((history) => history.items)
  const queue = useQueueStore((store) => store.queue)
  const check = checkVideoLink(link)
  const videoId = state.status === 'ready' ? state.video.id : check.ok ? check.id : undefined
  if (!videoId) return { videoId, saved: undefined, text: null, inQueue: null }
  const saved = lastSaved(items, videoId)
  const text =
    saved &&
    `You saved this video ${dateInSentence(saved.finishedAt)}: ${qualityName(saved.quality)}.${
      saved.isMissing ? ' That file was moved, renamed or deleted.' : ''
    }`
  return { videoId, saved, text: text ?? null, inQueue: queueText(queue, videoId) }
}

interface LeaveOut {
  /** The user does not want the pasted links again that were saved before. */
  isLeftOut: boolean
  leaveOut: (isLeftOut: boolean) => void
}
const useLeaveOutStore = create<LeaveOut>((set) => ({
  isLeftOut: false,
  leaveOut: (isLeftOut) => set({ isLeftOut }),
}))

/** Several pasted links, and which of them go to the queue. */
export function useLinksToAdd(links: readonly string[]) {
  const { isLeftOut, leaveOut } = useLeaveOutStore()
  const items = useHistoryStore((history) => history.items)
  const isNew = (link: string) => {
    const check = checkVideoLink(link)
    return !check.ok || !lastSaved(items, check.id)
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
