import type { Progress, QueueState } from '@shared/api'
import { useDownloadStore, type RunningDownload } from './download-store'
import { useQueueStore } from './queue-store'

type RunningNow =
  | { from: 'download'; title: string; progress: Progress | null; download: RunningDownload }
  | {
      from: 'queue'
      title: string
      progress: Progress | null
      item: QueueState['items'][number]
    }

/** What is being downloaded, with or without the queue. */
export function useRunningNow(): RunningNow | null {
  const download = useDownloadStore((state) => state.download)
  const { queue, progress: latest } = useQueueStore()
  if (download.status === 'running') {
    const { progress, video } = download
    return { from: 'download', title: video.title, progress, download }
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
