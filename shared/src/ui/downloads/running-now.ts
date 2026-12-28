import type { Progress, QueueState } from '@shared/api'
import { titleOf, useDownloadStore, type RunningDownload } from './download-store'
import { useQueueStore } from '@shared/ui/queue/queue-store'

type RunningNow =
  | {
      from: 'download'
      title: string
      progress: Progress | null
      download: RunningDownload
      /** A stream that is still running is being recorded. */
      isLive?: boolean
    }
  | {
      from: 'queue'
      title: string
      progress: Progress | null
      item: QueueState['items'][number]
      isLive?: false
    }

/** What the card of a running download is told. */
export interface RunningCard {
  jobId: string | null
  videoId: string
  small: string | null
  title: string
  about: string
  seconds: number | null
  progress: Progress | null
  /** In place of what the progress says. */
  step?: string
  warnings?: string[]
  isStopping?: boolean
  /** Before the download starts there are no files to ask about. */
  hasFiles: boolean
  onStop: (keepPartialFiles: boolean) => void
  /** Only for the recording of a stream. Takes what there is. */
  onFinish?: () => void
}

/** Whether a recording can end now with a file. Later that file is being made. */
export const canFinish = ({ progress, isStopping, onFinish }: RunningCard): boolean =>
  onFinish !== undefined && !isStopping && (!progress || progress.recorded !== undefined)

/** Takes the speed limit away from the running download only. */
export const liftSpeedLimit = (jobId: string) => void grabmux.liftSpeedLimit({ jobId })

/** What is being downloaded, with or without the queue. */
export function useRunningNow(): RunningNow | null {
  const download = useDownloadStore((state) => state.download)
  const { queue, progress: latest } = useQueueStore()
  if (download.status === 'running') {
    const { progress, video } = download
    return { from: 'download', title: titleOf(download), progress, download, isLive: video.isLive }
  }
  const item = queue?.items.find(({ state }) => state === 'running')
  if (!item) return null
  const progress = latest && latest.jobId === item.jobId ? latest.report : null
  return { from: 'queue', title: item.title, progress, item }
}

/** True while something is being downloaded, with or without the queue. */
export function useIsDownloading(): boolean {
  const isDownloading = useDownloadStore(({ download }) => download.status === 'running')
  const isQueueRunning = useQueueStore(({ queue }) => queue?.isRunning === true)
  return isDownloading || isQueueRunning
}
