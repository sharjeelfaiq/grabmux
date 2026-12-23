import { cn } from '@/lib/utils'
import { useAppStore, type Page } from '@/store/app-store'
import { useQueueStore } from '@/store/queue-store'

const PAGES: { page: Page; label: string }[] = [
  { page: 'download', label: 'Download' },
  { page: 'queue', label: 'Queue' },
  { page: 'history', label: 'History' },
  { page: 'settings', label: 'Settings' },
  { page: 'about', label: 'About' },
]

const NONE: never[] = []

export function PageMenu() {
  const { page: current, openPage } = useAppStore()
  const items = useQueueStore((state) => state.queue?.items ?? NONE)
  const left = items.filter(({ state }) => state === 'waiting' || state === 'running').length
  return (
    <nav
      aria-label="Pages"
      className="flex shrink-0 gap-6 border-b border-border bg-card px-5 md:px-8"
    >
      {PAGES.map(({ page, label }) => (
        <button
          key={page}
          type="button"
          aria-current={page === current ? 'page' : undefined}
          onClick={() => openPage(page)}
          className={cn(
            'border-b-3 pt-3 pb-2',
            page === current
              ? 'border-signal font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground hover:underline',
          )}
        >
          {label}
          {page === 'queue' && left > 0 && ` (${left})`}
        </button>
      ))}
    </nav>
  )
}
