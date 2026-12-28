import { useEffect, useId, useRef, useState, type ComponentProps } from 'react'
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
import { AFTER, SPEEDS, useWatchStore, type Watched } from '@shared/ui/watch/watch-store'
import { FILL_SCREEN, SKIPS, skipTo } from '@shared/ui/watch/skip'
import { KEYS_AND_MOUSE } from '@shared/ui/watch/watch-ways'
import { Button } from '@/ui/button'
import { IconButton } from '@/ui/icon'
import { WaysList } from './ways-list'
import { turnWhole, useIsWhole, WHOLE_SCREEN } from './whole-screen'
import { RadioChoices } from '@/ui/radio-choices'
import { Switch } from '@/ui/switch'

interface WatchOptionsProps {
  now: Watched
  time: { now: number; all: number }
  className: string
}

const ENTRY =
  'block w-full px-2 text-left font-semibold no-underline hover:bg-muted hover:text-foreground'

/** Everything that is seldom needed while watching. A right click opens it too. */
export function WatchOptions({ now, time, className }: WatchOptionsProps) {
  const id = useId()
  const menu = useRef<HTMLDivElement>(null)
  const { speed, after, fills, areOptionsOpen, change, openElsewhere } = useWatchStore()
  const isVideo = now.kind === 'video'
  const isWhole = useIsWhole()
  const subtitles = useSubtitleChoices()
  const askToDelete = useHistoryStore((state) => state.askToDelete)
  const listen = useListenStore((state) => state.open)
  useEffect(() => {
    if (areOptionsOpen) menu.current?.showPopover()
    else menu.current?.hidePopover()
  }, [areOptionsOpen])
  const entry = (name: string, run: () => void, key?: string) => (
    <Button
      variant="link"
      aria-keyshortcuts={key}
      onClick={() => {
        change({ areOptionsOpen: false })
        run()
      }}
      className={ENTRY}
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
      <IconButton name="more" label="Options" popoverTarget={id} className={className} />
      <div
        ref={menu}
        id={id}
        role="group"
        aria-label="Options"
        popover="auto"
        onToggle={({ newState }) => change({ areOptionsOpen: newState === 'open' })}
        className="menu m-0 mb-1 max-h-[calc(100%-0.5rem)] w-80 overflow-auto space-y-3 rounded-lg border border-border bg-card p-3 text-foreground [app-region:no-drag] [position-area:block-start_span-inline-start]"
      >
        {isVideo && (
          <>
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
          </>
        )}
        <div className="-mx-1.5">
          {entry(isWhole ? 'Back to the window' : WHOLE_SCREEN, turnWhole, 'F')}
          {isVideo &&
            SKIPS.map(({ by, name }) => (
              <Button
                key={name}
                variant="link"
                onClick={() => skipTo(time.now + by, time.all)}
                className={ENTRY}
              >
                {name}
              </Button>
            ))}
          {isVideo && entry(LISTEN_ONLY, () => listen(now.item, time.now, now.index))}
          {isVideo && !isStatus(now.item.videoId) && entry(READ_TEXT, () => showTextOf(now.item))}
          {isVideo &&
            entry('Only the video', () =>
              change({ isBare: true, note: 'A right click brings the buttons back.' }),
            )}
          {entry('Open in another app', () => void openElsewhere('open'))}
          {entry('Delete file', () => askToDelete([now.item]))}
          {isVideo && <Ways />}
        </div>
      </div>
    </>
  )
}

function Choice<T>(props: ComponentProps<typeof RadioChoices<T>>) {
  return (
    <div className="space-y-1">
      <p aria-hidden className="text-sm text-muted-foreground">
        {props.label}
      </p>
      <RadioChoices {...props} />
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
    <>
      <Button
        variant="link"
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => {
          setIsOpen(!isOpen)
          change({ hasSeenWays: true })
        }}
        className={ENTRY}
      >
        {name}
      </Button>
      {isOpen && <WaysList id={id} className="unfolds px-2 pt-1 pb-2" />}
    </>
  )
}
