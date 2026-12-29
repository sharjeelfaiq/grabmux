import { useState, type CSSProperties } from 'react'
import { glideMs } from '@shared/facts/downloads/pace'
import { cn } from '@/lib/utils'

/**
 * Two styles that show so many percent of something: one for what covers it from the left, and one
 * for the content inside, which stays where it is. The graphics chip can move both without the page.
 */
export function useGlide(percent: number): { cover: CSSProperties; content: CSSProperties } {
  const [last, setLast] = useState({ percent, ms: 0 })
  if (last.percent !== percent) setLast({ percent, ms: glideMs(last.percent, percent) })
  const transition = `translate ${last.ms}ms linear`
  return {
    cover: { translate: `${percent - 100}%`, transition },
    content: { translate: `${100 - percent}%`, transition },
  }
}

/** Grabmux waits for an answer. Without motion, the words beside it say so alone. */
export const WaitingLine = ({ className }: { className?: string }) => (
  <div
    aria-hidden
    className={cn(
      'h-1 shrink-0 overflow-hidden rounded-sm bg-track motion-reduce:hidden',
      className,
    )}
  >
    <div className="runs h-full w-1/3 rounded-sm bg-primary" />
  </div>
)

/** The place of words that are not known yet. It does not move, and screen readers do not hear it. */
export const Quiet = ({ width }: { width: number | string }) => (
  <span aria-hidden className="block h-3.5 max-w-full rounded-sm bg-muted" style={{ width }} />
)
