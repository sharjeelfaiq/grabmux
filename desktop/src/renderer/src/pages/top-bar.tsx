import { useEffect, useSyncExternalStore, type ReactNode } from 'react'
import { APP_NAME } from '@shared/app-info'
import { LinkField } from '@/features/sites/link-field'
import { Logo } from '../features/app/logo'
import { Icon, IconButton } from '@/ui/icon'
import { useAppStore, type HomePart } from '@shared/ui/app/app-store'
import { useHome, useWaitingCount } from '@shared/ui/home'
import type { IconName } from '@shared/ui/common/icons'
import { amountText, percentOf, shortProgressText } from '@shared/ui/downloads/progress-text'
import { useRunningNow } from '@shared/ui/downloads/running-now'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { savedLabel, seeSaved, useNewSaved } from '@shared/ui/saved/new-saved'
import { cn } from '@/lib/utils'
import { goTo } from '@/ui/page'

/** While another window is in front, as in Windows' own apps. */
const PALER = 'group-data-behind/bar:opacity-70'

const watchFront = (tell: () => void) => {
  const ends = new AbortController()
  for (const event of ['blur', 'focus'])
    window.addEventListener(event, tell, { signal: ends.signal })
  return () => ends.abort()
}

/**
 * The title bar: the parts of the app, the field for a link and Settings. The window moves with
 * everything between them, and Windows draws its three buttons on the right end.
 */
export function TopBar() {
  const { page, openPart, openPage } = useAppStore()
  const { isLoaded, isFirst } = useHome()
  // The first page has a larger field of its own, and there is nothing to look at yet.
  const isBare = page === 'home' && (!isLoaded || isFirst)
  const isBehind = useSyncExternalStore(watchFront, () => !document.hasFocus())
  return (
    <header
      data-behind={isBehind || undefined}
      className={cn(
        'group/bar relative z-10 flex min-h-12 shrink-0 items-center gap-x-2 gap-y-1 py-1 slim:flex-wrap pr-(--window-buttons) pl-4 [app-region:drag] md:pl-7 [&_a]:[app-region:no-drag] [&_button]:[app-region:no-drag]',
        // Nothing bright beside a video.
        page === 'watch' && 'bg-background text-foreground scheme-dark',
      )}
    >
      <button
        type="button"
        aria-label={`${APP_NAME}, home`}
        data-tip="Home"
        onClick={() => openPart('saved')}
        className={cn('mr-1 shrink-0 rounded-md', PALER)}
      >
        <Logo className="size-8" />
      </button>
      {!isBare && (
        <>
          <nav aria-label="Your videos" className={cn('flex gap-1', PALER)}>
            <SavedPart />
            <DownloadingPart />
          </nav>
          <div
            className={cn(
              'flex min-w-0 flex-1 justify-center px-1 lg:px-6',
              // A line of its own, below the buttons of Windows. A video needs that room itself.
              page === 'watch'
                ? 'slim:hidden'
                : 'slim:order-last slim:-mr-[calc(var(--window-buttons)-16px)] slim:basis-full slim:px-0',
            )}
          >
            <LinkField />
          </div>
        </>
      )}
      <IconButton
        name="settings"
        label="Settings"
        aria-current={page === 'home' || page === 'watch' ? undefined : 'page'}
        onClick={() => openPage('settings')}
        className={cn(PALER, isBare ? 'ml-auto' : 'slim:ml-auto')}
      />
    </header>
  )
}

interface PartProps {
  icon: IconName
  name: string
  part: HomePart
  /** What a screen reader says in place of the name. */
  label?: string
  children?: ReactNode
}

/** Its icon stands in place of the name only where the smallest window is enlarged. Before that, the field gets shorter. */
function Part({ icon, name, part, label = name, children }: PartProps) {
  const isOpen = useAppStore((state) => state.page === 'home' && state.part === part)
  const openPart = useAppStore((state) => state.openPart)
  return (
    <button
      type="button"
      aria-label={label}
      data-tip={name}
      aria-current={isOpen ? 'page' : undefined}
      onClick={() => {
        openPart(part)
        if (isOpen) goTo('top')
      }}
      className="target relative flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-[20px] px-2.5 font-semibold whitespace-nowrap text-muted-foreground hover:bg-muted hover:text-foreground active:rounded-md aria-[current]:bg-chosen aria-[current]:text-foreground min-[860px]:px-4"
    >
      <Icon name={icon} className="min-[620px]:hidden" />
      <span className="hidden min-[620px]:inline">{name}</span>
      {children}
    </button>
  )
}

/** A quiet point says that something was saved since Saved was open. */
function SavedPart() {
  const isOpen = useAppStore(({ page, part }) => page === 'home' && part === 'saved')
  const items = useHistoryStore((state) => state.items)
  const fresh = useNewSaved()
  useEffect(() => {
    if (isOpen) seeSaved()
  }, [isOpen, items])
  const count = isOpen ? 0 : fresh
  return (
    <Part icon="saved" name="Saved" part="saved" label={savedLabel(count)}>
      {count > 0 && <span className="absolute top-1 right-1 size-2 rounded-full bg-foreground" />}
    </Part>
  )
}

/** Says on every page how far the download is, or how many videos wait. */
function DownloadingPart() {
  const running = useRunningNow()
  const waiting = useWaitingCount()
  const part = { icon: 'downloading', name: 'Downloading', part: 'downloading' } as const
  if (running) {
    const { progress } = running
    return (
      <Part {...part} label={`Downloading, ${shortProgressText(progress)}`}>
        <span className="min-w-[4ch] text-left tabular-nums">
          {percentOf(progress) === null && !progress?.recorded ? '…' : amountText(progress)}
        </span>
      </Part>
    )
  }
  return (
    <Part {...part} label={waiting > 0 ? `Downloading, ${waiting} in the list` : 'Downloading'}>
      {waiting > 0 && <span className="tabular-nums">{waiting}</span>}
    </Part>
  )
}
