import { formatDuration } from '@shared/common/format-duration'

interface PositionProps {
  /** In seconds, like the length. */
  now: number
  all: number
  onSeek: (seconds: number) => void
}

/** How far a video or a sound is. It can be moved. */
export const Position = ({ now, all, onSeek }: PositionProps) => (
  <>
    <input
      type="range"
      aria-label="Position"
      aria-valuetext={`${formatDuration(now)} of ${formatDuration(all)}`}
      min={0}
      max={all || 1}
      step="any"
      value={now}
      onChange={({ target }) => onSeek(Number(target.value))}
      className="h-6 min-w-0 flex-1 cursor-pointer accent-primary"
    />
    <span className="tabular-nums">
      {formatDuration(now)} / {formatDuration(all)}
    </span>
  </>
)
