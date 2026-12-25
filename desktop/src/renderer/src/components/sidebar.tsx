import type { Progress } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { formatTimeLeft } from '@shared/format-time-left'
import { Logo } from '@/components/logo'
import { cn } from '@/lib/utils'
import { useAppStore, type Page } from '@shared/ui/app-store'
import { useDownloadStore } from '@shared/ui/download-store'
import { useQueueStore } from '@shared/ui/queue-store'

const PAGES: { page: Page; label: string }[] = [
  { page: 'download', label: 'Download' },
  { page: 'queue', label: 'Queue' },
  { page: 'history', label: 'History' },
  { page: 'settings', label: 'Settings' },
]

const NONE: never[] = []

export function Sidebar() {
  return (
    <div className="flex min-h-0 flex-col overflow-auto bg-sidebar px-2 pt-1 pb-4 md:px-3">
      <p className="mb-4 flex items-center gap-2 px-1 font-display text-[17px] leading-none font-semibold md:mb-6 md:gap-2.5 md:px-2 md:text-xl">
        <Logo className="w-6 md:w-7" />
        {APP_NAME}
      </p>
      <PageMenu />
      <RunningNow />
    </div>
  )
}

function PageMenu() {
  const { page: open, openPage } = useAppStore()
  // About is a part of Settings.
  const current = open === 'about' ? 'settings' : open
  const items = useQueueStore((state) => state.queue?.items ?? NONE)
  const left = items.filter(({ state }) => state === 'waiting' || state === 'running').length
  return (
    <nav aria-label="Pages" className="space-y-1">
      {PAGES.map(({ page, label }) => {
        const count = page === 'queue' && left > 0 ? left : null
        return (
          <button
            key={page}
            type="button"
            aria-label={count ? `${label} (${count})` : undefined}
            aria-current={page === current ? 'page' : undefined}
            onClick={() => openPage(page)}
            className={cn(
              'flex min-h-10 w-full items-center justify-between rounded-md border-l-4 pr-3 pl-2',
              page === current
                ? 'border-signal bg-card font-semibold'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:underline',
            )}
          >
            {label}
            {count && <span className="tabular-nums">{count}</span>}
          </button>
        )
      })}
    </nav>
  )
}

/** Follows a download from the pages that do not show it themselves. */
function RunningNow() {
  const { page, openPage } = useAppStore()
  const { download, showDownload } = useDownloadStore()
  const { queue, progress: latest } = useQueueStore()
  const queued = queue?.items.find(({ state }) => state === 'running')

  if (download.status === 'running') {
    if (page === 'download') return null
    const open = () => {
      showDownload()
      openPage('download')
    }
    return <Running title={download.video.title} progress={download.progress} onOpen={open} />
  }
  if (!queued || page === 'queue') return null
  const progress = latest && latest.jobId === queued.jobId ? latest.report : null
  return <Running title={queued.title} progress={progress} onOpen={() => openPage('queue')} />
}

interface RunningProps {
  title: string
  progress: Progress | null
  onOpen: () => void
}

function Running({ title, progress, onOpen }: RunningProps) {
  const percent = progress ? progress.percent : 0
  const text = [
    percent === null ? 'Size unknown' : `${Math.floor(percent)}%`,
    progress?.secondsLeft != null && formatTimeLeft(progress.secondsLeft),
  ]
  return (
    <button
      type="button"
      onClick={onOpen}
      className="mt-auto rounded-md px-2 pt-4 text-left text-[13px] hover:underline"
    >
      <span className="sr-only">Now downloading: </span>
      <span className="block truncate font-semibold">{title}</span>
      <ProgressLine percent={percent} className="my-1.5 h-2" />
      <span className="text-muted-foreground tabular-nums">{text.filter(Boolean).join(', ')}</span>
    </button>
  )
}

/** Only a drawing. The words beside it say the same. */
export function ProgressLine({
  percent,
  className,
}: {
  percent: number | null
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn('block overflow-hidden rounded-md border border-input bg-card', className)}
    >
      <span className="block h-full bg-signal" style={{ width: `${percent ?? 0}%` }} />
    </span>
  )
}
