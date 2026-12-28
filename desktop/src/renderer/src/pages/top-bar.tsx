import { useEffect, type ReactNode } from 'react'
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

/**
 * The title bar: the parts of the app, the field for a link and Settings. The window moves with
 * everything between them, and Windows draws its three buttons on the right end.
 */
export function TopBar() {
  const { page, openPart, openPage } = useAppStore()
  const { isLoaded, isFirst } = useHome()
  // The first page has a larger field of its own, and there is nothing to look at yet.
  const isBare = page === 'home' && (!isLoaded || isFirst)
  return (
    <header className="relative z-10 flex h-16 shrink-0 items-center gap-2 pr-(--window-buttons) pl-4 [app-region:drag] md:pl-7 [&_a]:[app-region:no-drag] [&_button]:[app-region:no-drag]">
      <button
        type="button"
        aria-label={`${APP_NAME}, home`}
        data-tip="Home"
        onClick={() => openPart('saved')}
        className="mr-1 shrink-0 rounded-md"
      >
        <Logo className="size-9" />
      </button>
      {!isBare && (
        <>
          <nav aria-label="Your videos" className="flex">
            <SavedPart />
            <DownloadingPart />
          </nav>
          <div className="flex min-w-0 flex-1 justify-center px-1 lg:px-6">
            <LinkField />
          </div>
        </>
      )}
      <IconButton
        name="settings"
        label="Settings"
        aria-current={page === 'home' || page === 'watch' ? undefined : 'page'}
        onClick={() => openPage('settings')}
        className={cn('size-10', isBare && 'ml-auto')}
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

/** In a narrow window its icon stands in place of the name, so that the field keeps its room. */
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
      className="relative flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-md px-2 font-semibold whitespace-nowrap text-muted-foreground after:absolute after:inset-x-2 after:-bottom-1 after:h-0.75 after:rounded-sm hover:text-foreground aria-[current]:text-foreground aria-[current]:after:bg-primary"
    >
      <Icon name={icon} className="min-[860px]:hidden" />
      <span className="hidden min-[860px]:inline">{name}</span>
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
