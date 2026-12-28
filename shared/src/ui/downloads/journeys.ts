import { useVideoStore } from '@shared/ui/video/video-store'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useDownloadStore } from './download-store'

/** Where the picture of a video can stand on its way: in the panel, at the top of Downloading, below that, or in a row. */
export type StopKind = 'panel' | 'now' | 'last' | 'row'
export interface Stop {
  /** The frame on the screen. */
  key: unknown
  videoId: string
  kind: StopKind
}

/** All that can take a picture to another place. A new one draws the pictures anew, and progress does not count. */
export function useMoment() {
  const queue = useQueueStore((state) => state.queue)
  const added = useQueueStore((state) => state.added)
  const read = useVideoStore(({ state }) => state.status)
  const status = useDownloadStore(({ download }) => download.status)
  return { queue, added, read, status }
}
export type Moment = ReturnType<typeof useMoment>

/**
 * Which pictures go from one place to another: those whose frame is gone, while another one for the same video has
 * come. Rows give way to each other by themselves. Whoever only closes a panel sends nothing to the queue.
 */
export function journeysOf<S extends Stop>(
  before: readonly S[],
  now: readonly S[],
  wasAdded: boolean,
): { from: S; to: S }[] {
  // The frame of a playlist stays, and shows its next video.
  const isIn = (stops: readonly S[], { key, videoId }: S) =>
    stops.some((one) => one.key === key && one.videoId === videoId)
  return before.flatMap((from) => {
    if (from.kind === 'last' || isIn(now, from)) return []
    const to = now.find(
      (one) =>
        one.videoId === from.videoId &&
        one.kind !== 'panel' &&
        !(one.kind === 'row' && from.kind === 'row') &&
        (!isIn(before, one) || (wasAdded && from.kind === 'panel')),
    )
    return to ? [{ from, to }] : []
  })
}

/** While the user reads about another video, nothing moves behind it. */
export const isFree = ({ read }: Moment): boolean => read === 'empty' || read === 'rejected'
