import { APP_NAME } from '@shared/app-info'
import { Logo } from '@/components/logo'
import { cn } from '@/lib/utils'
import { useMenu, useRunningNow } from '@shared/ui/menu'
import { percentOf, shortProgressText } from '@shared/ui/progress-text'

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
  const menu = useMenu()
  return (
    <nav aria-label="Pages" className="space-y-1">
      {menu.map(({ page, label, isCurrent, count, open }) => {
        return (
          <button
            key={page}
            type="button"
            aria-label={count ? `${label} (${count})` : undefined}
            aria-current={isCurrent ? 'page' : undefined}
            onClick={open}
            className={cn(
              'flex min-h-10 w-full items-center justify-between rounded-md border-l-4 pr-3 pl-2',
              isCurrent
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
  const running = useRunningNow()
  if (!running) return null
  const { title, progress, open } = running
  const percent = percentOf(progress)
  const text = shortProgressText(progress)
  return (
    <button
      type="button"
      onClick={open}
      className="mt-auto rounded-md px-2 pt-4 text-left text-[13px] hover:underline"
    >
      <span className="sr-only">Now downloading: </span>
      <span className="block truncate font-semibold">{title}</span>
      <ProgressLine percent={percent} className="my-1.5 h-2" />
      <span className="text-muted-foreground tabular-nums">{text}</span>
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
