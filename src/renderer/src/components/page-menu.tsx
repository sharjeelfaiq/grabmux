import { cn } from '@/lib/utils'
import { useAppStore, type Page } from '@/store/app-store'

const PAGES: { page: Page; label: string }[] = [
  { page: 'download', label: 'Download' },
  { page: 'settings', label: 'Settings' },
  { page: 'about', label: 'About' },
]

export function PageMenu() {
  const { page: current, openPage } = useAppStore()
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
        </button>
      ))}
    </nav>
  )
}
