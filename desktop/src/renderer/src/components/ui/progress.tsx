import { useState, type CSSProperties } from 'react'
import { glideMs } from '@shared/pace'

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

/** How far a download is, as a thin bar. */
export function ProgressBar({ percent }: { percent: number }) {
  const { cover } = useGlide(percent)
  return (
    <span aria-hidden className="block h-1 overflow-hidden rounded-sm bg-muted">
      <span className="block h-full bg-primary" style={cover} />
    </span>
  )
}

/** Grabmux waits for an answer. Without motion, the words beside it say so alone. */
export const WaitingLine = () => (
  <div
    aria-hidden
    className="h-1 shrink-0 overflow-hidden rounded-sm bg-muted motion-reduce:hidden"
  >
    <div className="runs h-full w-1/3 rounded-sm bg-primary" />
  </div>
)
