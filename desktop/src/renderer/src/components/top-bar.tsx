import { APP_NAME } from '@shared/app-info'
import { LinkField } from '@/components/link-field'
import { Logo } from '@/components/logo'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@shared/ui/app-store'
import { percentOf, shortProgressText } from '@shared/ui/progress-text'
import { useRunningNow } from '@shared/ui/running-now'

/** The link field and the way to the other pages. */
export function TopBar() {
  const { page, openPage } = useAppStore()
  const isHome = page === 'home'
  return (
    <header className="shrink-0">
      <div className="flex items-start gap-4 px-4 pt-1 pb-4 md:px-7">
        <button
          type="button"
          aria-label={`${APP_NAME}, home`}
          aria-current={isHome ? 'page' : undefined}
          onClick={() => openPage('home')}
          className="mt-2 shrink-0 rounded-md"
        >
          <Logo className="size-10" />
        </button>
        <LinkField />
        <SettingsButton />
      </div>
      {!isHome && <RunningNow />}
    </header>
  )
}

export function SettingsButton() {
  const { page, openPage } = useAppStore()
  const isHome = page === 'home'
  return (
    <Button
      autoFocus={!isHome}
      className="mt-2 min-h-10"
      onClick={() => openPage(isHome ? 'settings' : 'home')}
    >
      {isHome ? 'Settings' : 'Done'}
    </Button>
  )
}

/** Follows a download from the pages that do not show it themselves. */
function RunningNow() {
  const running = useRunningNow()
  const openPage = useAppStore((state) => state.openPage)
  if (!running) return null
  const { title, progress } = running
  return (
    <button
      type="button"
      onClick={() => openPage('home')}
      className="block w-full px-4 pb-3 text-left text-sm hover:underline md:px-7"
    >
      <span className="flex gap-3">
        <span className="sr-only">Now downloading: </span>
        <span className="min-w-0 truncate font-semibold">{title}</span>
        <span className="shrink-0 text-muted-foreground tabular-nums">
          {shortProgressText(progress)}
        </span>
      </span>
      <span aria-hidden className="mt-1.5 block h-1 overflow-hidden rounded-sm bg-muted">
        <span
          className="block h-full bg-primary"
          style={{ width: `${percentOf(progress) ?? 0}%` }}
        />
      </span>
    </button>
  )
}
