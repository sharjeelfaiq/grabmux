import { useEffect, useId, useRef, useState, type ComponentProps } from 'react'
import { favouriteEntry, turnFavourite, useIsFavourite } from '@shared/ui/saved/favourites'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { LISTEN_ONLY, useListenStore } from '@shared/ui/listen/listen-store'
import { READ_TEXT, showTextOf } from '@shared/ui/text/video-text-store'
import { isStatus } from '@shared/facts/statuses/status'
import {
  SUBTITLE_SIZE,
  SIZES,
  SUBTITLES,
  useSubtitleChoices,
} from '@shared/ui/watch/subtitle-store'
import { AFTER } from '@shared/ui/watch/watch-order'
import { SPEEDS, useWatchStore, type Watched } from '@shared/ui/watch/watch-store'
import { FILL_SCREEN, KEYS_AND_MOUSE } from '@shared/ui/watch/watch-ways'
import { Button } from '@/ui/button'
import { IconButton } from '@/ui/icon'
import { MENU_PART, MenuBox, opensMenu } from '@/ui/menus/menu-box'
import { MenuGroup } from '@/ui/menus/more-menu'
import { WaysList } from './ways-list'
import { turnWhole, useIsWhole, wholeName } from './whole-screen'
import { Connected } from '@/ui/connected'
import { Switch } from '@/ui/switch'
import { cn } from '@/lib/utils'

interface WatchOptionsProps {
  now: Watched
  time: { now: number; all: number }
  className: string
}

/** Everything that is seldom needed while watching. A right click opens it too. */
export function WatchOptions({ now, time, className }: WatchOptionsProps) {
  const id = useId()
  const menu = useRef<HTMLDivElement>(null)
  const { speed, after, fills, areOptionsOpen, change, openElsewhere } = useWatchStore()
  const isVideo = now.kind === 'video'
  const isWhole = useIsWhole()
  const isFavourite = useIsFavourite(now.item.id)
  const subtitles = useSubtitleChoices()
  const askToDelete = useHistoryStore((state) => state.askToDelete)
  const listen = useListenStore((state) => state.open)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (areOptionsOpen) menu.current?.showPopover({ source: button.current! })
    else menu.current?.hidePopover()
  }, [areOptionsOpen])
  const entry = (name: string, run: () => void, key?: string, className?: string) => (
    <Button
      variant="line"
      role="menuitem"
      aria-keyshortcuts={key}
      className={className}
      onClick={() => {
        change({ areOptionsOpen: false })
        run()
      }}
    >
      {name}
      {key && (
        <span aria-hidden className="float-right font-normal text-muted-foreground">
          {key}
        </span>
      )}
    </Button>
  )
  return (
    <>
      <IconButton
        ref={button}
        name="more"
        label="Options"
        className={className}
        // The arrows go to the next video.
        {...opensMenu(id, { withArrows: false })}
        // It has choices too, which no menu may have for a screen reader.
        aria-haspopup={undefined}
      />
      <MenuBox
        ref={menu}
        id={id}
        role="group"
        aria-label="Options"
        onToggle={({ newState }) => change({ areOptionsOpen: newState === 'open' })}
        // The bar with its button is at the end of the window, so there is always enough room above it.
        className="max-h-[calc(100%-0.5rem)] w-96 max-w-[calc(100%-0.5rem)] space-y-1 [position-area:block-start_span-inline-start] [position-try-fallbacks:none]"
      >
        {isVideo && (
          <div className={cn(MENU_PART, 'space-y-3 px-3 pt-2 pb-3')}>
            <Choice
              label="Speed"
              choices={SPEEDS}
              chosen={speed}
              onChange={(speed) => change({ speed })}
            />
            <Choice
              label="After the video"
              choices={AFTER}
              chosen={after}
              onChange={(after) => change({ after })}
            />
            {subtitles && (
              <>
                <Choice
                  label={SUBTITLES}
                  choices={subtitles.choices}
                  chosen={subtitles.shown}
                  onChange={subtitles.choose}
                />
                <Choice
                  label={SUBTITLE_SIZE}
                  choices={SIZES}
                  chosen={subtitles.size}
                  onChange={subtitles.setSize}
                />
              </>
            )}
            <div className="flex items-center justify-between gap-4">
              <p aria-hidden className="text-sm text-muted-foreground">
                {FILL_SCREEN}
              </p>
              <Switch
                label={FILL_SCREEN}
                isOn={fills === true}
                onChange={(fills) => change({ fills })}
              />
            </div>
          </div>
        )}
        <div role="menu" aria-label="More options">
          <MenuGroup name="Open and share">
            {entry(wholeName(isWhole), turnWhole, 'F')}
            {isVideo &&
              entry(
                favouriteEntry(isFavourite),
                () => void turnFavourite(now.item.id, (note) => change({ note })),
                'H',
              )}
            {isVideo && entry(LISTEN_ONLY, () => listen(now.item, time.now, now.index))}
            {isVideo && !isStatus(now.item.videoId) && entry(READ_TEXT, () => showTextOf(now.item))}
            {isVideo &&
              entry('Only the video', () =>
                change({ isBare: true, note: 'A right click brings the buttons back.' }),
              )}
            {entry('Open in another app', () => void openElsewhere('open'))}
          </MenuGroup>
        </div>
        {isVideo && <Ways />}
        <div role="menu" aria-label="Delete">
          <MenuGroup name="Delete">
            {entry('Delete file', () => askToDelete([now.item]), undefined, 'text-destructive')}
          </MenuGroup>
        </div>
      </MenuBox>
    </>
  )
}

function Choice<T>(props: ComponentProps<typeof Connected<T>>) {
  return (
    <div className="space-y-1">
      <p aria-hidden className="text-sm text-muted-foreground">
        {props.label}
      </p>
      <Connected {...props} />
    </div>
  )
}

/** The keys and the clicks that no button shows. */
function Ways() {
  const [isOpen, setIsOpen] = useState(false)
  const id = useId()
  const { name } = KEYS_AND_MOUSE
  const change = useWatchStore((state) => state.change)
  return (
    <div className={MENU_PART}>
      <Button
        variant="line"
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => {
          setIsOpen(!isOpen)
          change({ hasSeenWays: true })
        }}
      >
        {name}
      </Button>
      {isOpen && <WaysList id={id} className="unfolds px-3 pt-1 pb-2" />}
    </div>
  )
}
