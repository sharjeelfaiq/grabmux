import type { Progress, QueueState } from '@shared/api'
import { useAppStore, type Page } from './app-store'
import { useDownloadStore } from './download-store'
import { useQueueStore } from './queue-store'

const PAGES: { page: Page; label: string }[] = [
  { page: 'download', label: 'Download' },
  { page: 'queue', label: 'Queue' },
  { page: 'history', label: 'History' },
  { page: 'settings', label: 'Settings' },
]

/** Some pages are a part of Settings. Null for those in the menu. */
export const pageAbove = (page: Page): Page | null =>
  page === 'about' || page === 'sites' ? 'settings' : null

const NONE: QueueState['items'] = []

/** The pages in the menu. The queue also has the number of videos that are not saved yet. */
export function useMenu() {
  const { page: open, openPage } = useAppStore()
  const items = useQueueStore((state) => state.queue?.items ?? NONE)
  const current = pageAbove(open) ?? open
  const left = items.filter(({ state }) => state === 'waiting' || state === 'running').length
  return PAGES.map(({ page, label }) => ({
    page,
    label,
    isCurrent: page === current,
    count: page === 'queue' && left > 0 ? left : null,
    open: () => openPage(page),
  }))
}

interface RunningNow {
  title: string
  progress: Progress | null
  open: () => void
}

/** The running download, for the pages that do not show it themselves. */
export function useRunningNow(): RunningNow | null {
  const { page, openPage } = useAppStore()
  const { download, showDownload } = useDownloadStore()
  const { queue, progress: latest } = useQueueStore()
  if (download.status === 'running') {
    if (page === 'download') return null
    const open = () => {
      showDownload()
      openPage('download')
    }
    return { title: download.video.title, progress: download.progress, open }
  }
  const queued = queue?.items.find(({ state }) => state === 'running')
  if (!queued || page === 'queue') return null
  const progress = latest && latest.jobId === queued.jobId ? latest.report : null
  return { title: queued.title, progress, open: () => openPage('queue') }
}

/** True while something is being downloaded, with or without the queue. */
export function useIsDownloading(): boolean {
  const isDownloading = useDownloadStore(({ download }) => download.status === 'running')
  const isQueueRunning = useQueueStore(({ queue }) => queue?.isRunning === true)
  return isDownloading || isQueueRunning
}
