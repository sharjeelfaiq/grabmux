import { useEffect, useRef, useState, type WheelEvent } from 'react'
import { formatDuration } from '@shared/common/format-duration'
import { useIsHeld } from '@shared/ui/text/video-text-store'
import { isFromHistory, useWatchStore } from '@shared/ui/watch/watch-store'
import { useWatched } from '@shared/ui/watch/watch-view'
import { isEdge } from '@shared/ui/watch/watch-ways'
import { DeleteDialog } from '@/features/saved/delete-dialog'
import { Tag, useSavedPicture } from '@/ui/picture'
import { Button } from '@/ui/button'
import { Icon, IconButton } from '@/ui/icon'
import { Position } from '@/ui/position'
import { SavedPhoto } from '@/features/watch/saved-photo'
import { SavedVideo } from '@/features/watch/saved-video'
import { ON_PICTURE, SideButtons } from '@/features/watch/side-buttons'
import { Subtitles } from '@/features/watch/subtitles'
import { useWatchKeys } from '@/features/watch/watch-keys'
import { turnWhole, useIsQuiet, useIsWhole, wholeName } from '@/features/watch/whole-screen'
import { cn } from '@/lib/utils'
import { Title } from '@/ui/title'

/** After so long a press counts as holding. */
const HOLD_MS = 300
/** The wheel has to rest so long before it goes on to another video. */
const WHEEL_REST_MS = 150

/** One saved video or photo at a time. The wheel, the arrow keys and two buttons go to the others. */
export function WatchPage() {
  const { list, at, show, close, change, isPaused, isMuted, isFast, isBare, note } = useWatchStore()
  const tell = useWatchStore((state) => state.tell)
  const { now, hasBefore, hasNext, beforeLabel, nextLabel } = useWatched()
  const isPhoto = now?.kind === 'photo'
  const isHeld = useIsHeld()
  const picture = useSavedPicture(now && isFromHistory(now) ? now.item.videoId : null)
  const page = useRef<HTMLElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [time, setTime] = useState({ now: 0, all: 0 })
  useWatchKeys(video)
  useEffect(() => page.current?.focus(), [])
  usePauses()
  const isQuiet = useIsQuiet(page, isPhoto)
  const isWhole = useIsWhole()
  useDarkWindow()
  const hear = (now: number, all: number) => {
    setTime({ now, all })
    tell(now, all)
  }
  const turn = useWheel((by) => show(at + by))
  const press = useHold()
  // Everything on a PC is from the history.
  if (!list || !now || !isFromHistory(now)) return null
  const buttons = (
    <>
      <div className="absolute inset-x-0 top-0 flex items-center gap-2 bg-linear-to-b from-tag to-transparent px-4 pt-3 pb-8 md:px-7 low:pt-1 low:pb-2">
        <IconButton
          name="back"
          label="Back"
          aria-keyshortcuts="Escape"
          onClick={close}
          className={ON_PICTURE}
        />
        <Title as="h1" className="min-w-0 flex-1 truncate font-semibold">
          {now.title}
        </Title>
        {!isPhoto && (
          <IconButton
            name={isMuted ? 'muted' : 'sound'}
            label={isMuted ? 'Sound on' : 'Sound off'}
            aria-keyshortcuts="M"
            onClick={() => change({ isMuted: !isMuted })}
            className={ON_PICTURE}
          />
        )}
      </div>
      <SideButtons now={now} time={time} />
      <div className="absolute top-1/2 right-5 grid -translate-y-1/2 gap-2 md:right-8 low:top-auto low:right-auto low:bottom-14 low:left-4 low:translate-y-0 low:grid-flow-col">
        <IconButton
          name="up"
          label={beforeLabel}
          aria-keyshortcuts="ArrowUp"
          disabled={!hasBefore}
          onClick={() => show(at - 1)}
          className={ON_PICTURE}
        />
        <IconButton
          name="down"
          label={nextLabel}
          aria-keyshortcuts="ArrowDown"
          disabled={!hasNext}
          onClick={() => show(at + 1)}
          className={ON_PICTURE}
        />
      </div>
      {!isPhoto && (
        <div className="absolute inset-x-0 bottom-0 flex items-center gap-4 bg-linear-to-t from-tag to-transparent px-4 pt-8 pb-4 md:px-7 low:py-2">
          <IconButton
            name={isPaused ? 'play' : 'pause'}
            label={isPaused ? 'Play' : 'Pause'}
            aria-keyshortcuts="Space"
            onClick={() => change({ isPaused: !isPaused })}
            // Its form says it too: round to play, with corners to pause.
            className={cn(ON_PICTURE, 'size-12', isPaused ? 'rounded-[24px]' : 'rounded-lg')}
          />
          <Position
            {...time}
            onSeek={(now) => {
              if (video.current) video.current.currentTime = now
              // The player says it only when it has arrived, and the user may leave before.
              hear(now, time.all)
            }}
          />
          <IconButton
            name={isWhole ? 'window' : 'whole'}
            label={wholeName(isWhole)}
            aria-keyshortcuts="F"
            onClick={turnWhole}
            className={ON_PICTURE}
          />
        </div>
      )}
    </>
  )
  return (
    <>
      <main
        ref={page}
        tabIndex={-1}
        aria-label="Watch"
        data-picture={picture ?? undefined}
        onWheel={turn}
        className={cn(
          'relative min-h-0 flex-1 overflow-hidden bg-stage text-foreground scheme-dark outline-none',
          isQuiet && 'cursor-none',
        )}
      >
        <div
          data-watch-picture
          className="absolute inset-0"
          {...press}
          // Its two presses have paused the video and played it again.
          onDoubleClick={turnWhole}
          onContextMenu={(event) => {
            event.preventDefault()
            change({ isBare: false, areOptionsOpen: true })
          }}
        >
          {list
            .slice(at, at + 2)
            .filter(isFromHistory)
            .map((one) =>
              one.kind === 'photo' ? (
                <SavedPhoto key={one.key} one={one} isShown={one === now} />
              ) : (
                <SavedVideo
                  key={one.key}
                  one={one}
                  ref={one === now ? video : undefined}
                  isShown={one === now}
                  isHeld={isHeld}
                  onTime={hear}
                />
              ),
            )}
          {isPaused && !isPhoto && (
            <span className="pointer-events-none absolute inset-0 m-auto grid size-18 place-items-center rounded-full bg-tag">
              <Icon name="play" className="size-9" />
            </span>
          )}
        </div>
        {/* Only for growing-picture.ts, which puts the picture from the list here. */}
        <div data-grow className="pointer-events-none absolute inset-0" />
        {!isBare && <div className={cn('quiet', isQuiet && 'is-quiet')}>{buttons}</div>}
        {!isBare && <FromPlace />}
        {isFast && <Tag className="top-18 left-1/2 -translate-x-1/2">2x</Tag>}
        <div
          className={cn(
            'pointer-events-none absolute inset-x-0 flex flex-col items-center gap-2',
            // In a low window, the buttons on the right stand beside each other below it.
            isBare
              ? 'bottom-6'
              : 'bottom-20 low:bottom-26 [@media(max-height:780px)]:not-low:bottom-34',
          )}
        >
          {note && (
            <p
              role="status"
              className="w-fit max-w-[min(80%,calc(100%-10rem))] rounded-md bg-tag px-3 py-1.5 wrap-anywhere"
            >
              {note}
            </p>
          )}
          {!isPhoto && <Subtitles seconds={time.now} />}
        </div>
      </main>
      <DeleteDialog />
    </>
  )
}

/** Says for a moment that a long video did not begin at its beginning. */
function FromPlace() {
  const { from, startOver } = useWatchStore()
  if (from === null) return null
  return (
    <p
      role="status"
      className="absolute top-20 left-4 flex items-center gap-4 rounded-md bg-tag px-4 py-0.5 md:left-7 low:top-12"
    >
      From {formatDuration(from)}
      <Button variant="plain" size="small" onClick={startOver} className="-mr-3">
        From the beginning
      </Button>
    </p>
  )
}

/** One turn of the wheel goes on by one video, however far it was turned. */
function useWheel(move: (by: 1 | -1) => void) {
  const restsAt = useRef(0)
  return ({ deltaY, timeStamp }: WheelEvent) => {
    const isNew = timeStamp > restsAt.current
    restsAt.current = timeStamp + WHEEL_REST_MS
    if (isNew && deltaY !== 0) move(deltaY > 0 ? 1 : -1)
  }
}

const isPhotoNow = () => {
  const { list, at } = useWatchStore.getState()
  return list?.[at]?.kind === 'photo'
}

/** A short press pauses. Holding one of the edges plays fast until it is let go. */
function useHold() {
  const { change } = useWatchStore()
  const end = useRef(() => undefined as void)
  useEffect(() => () => end.current(), [])
  return {
    onPointerDown: ({ button, clientX, currentTarget }: React.PointerEvent<HTMLElement>) => {
      if (button !== 0) return
      end.current()
      const { left, width } = currentTarget.getBoundingClientRect()
      // A photo has nothing to pause or to play faster.
      const canHold = !isPhotoNow() && isEdge(clientX - left, width)
      const hold = () => canHold && change({ isFast: true, isPaused: false })
      const timer = setTimeout(hold, HOLD_MS)
      const listening = new AbortController()
      end.current = () => {
        clearTimeout(timer)
        listening.abort()
      }
      const letGo = ({ type, target }: Event) => {
        end.current()
        const { isFast, isPaused } = useWatchStore.getState()
        if (isFast) return change({ isFast: false })
        // Let go somewhere else, it was no press on the picture.
        const isPress = type === 'pointerup' && currentTarget.contains(target as Node)
        if (isPress && !isPhotoNow()) change({ isPaused: !isPaused })
      }
      // The mouse may slip onto a button or out of the window until then.
      for (const name of ['pointerup', 'pointercancel', 'blur'])
        window.addEventListener(name, letGo, { signal: listening.signal })
    },
  }
}

/** The three buttons of Windows get a dark ground too, see open-window.ts. */
function useDarkWindow(): void {
  useEffect(() => {
    const colour = document.createElement('meta')
    colour.name = 'theme-color'
    colour.content = '#000000'
    document.head.append(colour)
    return () => colour.remove()
  }, [])
}

/** Nothing plays while the window is out of sight. */
function usePauses(): void {
  useEffect(() => {
    const { change } = useWatchStore.getState()
    const look = () => document.hidden && change({ isPaused: true })
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [])
}
