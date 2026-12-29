import { useState, type PointerEvent } from 'react'
import { formatDuration } from '@shared/common/format-duration'

interface PositionProps {
  /** In seconds, like the length. */
  now: number
  all: number
  onSeek: (seconds: number) => void
}

const HANDLE =
  '[&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:w-1 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-xs [&::-webkit-slider-thumb]:bg-foreground'
const HANDLE_WIDTH = 4
const LINE = 'pointer-events-none absolute top-1/2 h-1.5 -translate-y-1/2 rounded-xs'

/** Where the handle begins, for a share of the line. It stays inside the line at both ends. */
const placeOf = (share: number) => `${share} * (100% - ${HANDLE_WIDTH}px)`

/** How far a video or a sound is. It can be moved, and the time below the mouse is said above it. */
export function Position({ now, all, onSeek }: PositionProps) {
  /** The share of the line at which the mouse is. */
  const [pointed, setPointed] = useState<number | null>(null)
  const share = all > 0 ? Math.min(now / all, 1) : 0
  const point = ({ clientX, currentTarget }: PointerEvent) => {
    const { left, width } = currentTarget.getBoundingClientRect()
    const place = (clientX - left - HANDLE_WIDTH / 2) / (width - HANDLE_WIDTH)
    setPointed(Math.min(Math.max(place, 0), 1))
  }
  return (
    <>
      <div className="relative h-10 min-w-0 flex-1">
        <div
          className={`${LINE} left-0 bg-primary`}
          style={{ width: `max(0px, ${placeOf(share)} - 4px)` }}
        />
        <div
          className={`${LINE} right-0 bg-track`}
          style={{ left: `min(100%, ${placeOf(share)} + ${HANDLE_WIDTH + 4}px)` }}
        />
        <input
          type="range"
          aria-label="Position"
          aria-valuetext={`${formatDuration(now)} of ${formatDuration(all)}`}
          min={0}
          max={all || 1}
          step="any"
          value={now}
          onChange={({ target }) => onSeek(Number(target.value))}
          onPointerMove={point}
          onPointerLeave={() => setPointed(null)}
          onPointerCancel={() => setPointed(null)}
          className={`absolute inset-0 size-full cursor-pointer appearance-none rounded-xs bg-transparent ${HANDLE}`}
        />
        {pointed !== null && all > 0 && (
          <span
            aria-hidden
            data-pointed
            className="pointer-events-none absolute bottom-full -translate-x-1/2 rounded-sm bg-tag px-2 text-sm leading-7 font-semibold text-tag-foreground tabular-nums"
            // Long times are at most twice as wide as this, so they stay above the line.
            style={{ left: `clamp(2.25rem, ${pointed * 100}%, 100% - 2.25rem)` }}
          >
            {formatDuration(pointed * all)}
          </span>
        )}
      </div>
      <span className="tabular-nums">
        {formatDuration(now)} / {formatDuration(all)}
      </span>
    </>
  )
}
