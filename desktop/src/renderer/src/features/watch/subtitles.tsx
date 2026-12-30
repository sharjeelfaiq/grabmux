import { useEffect, useRef, useState } from 'react'
import { useAppStore } from '@shared/ui/app/app-store'
import { subtitleAt } from '@shared/ui/watch/subtitle-lines'
import { useSubtitleStore } from '@shared/ui/watch/subtitle-store'

/** In rem, so that they grow with all other letters. */
const SIZE = { small: 1.125, normal: 1.5, large: 2 }
/** Longer lines are hard to read. */
const MOST_LETTERS = 42

/** What is being said, for the second that is on the picture. */
export function Subtitles({ seconds }: { seconds: number }) {
  const lines = useSubtitleStore((state) => state.lines)
  const size = SIZE[useAppStore((state) => state.settings?.subtitleSize) ?? 'normal']
  const room = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => entry && setWidth(entry.contentRect.width))
    if (room.current) watcher.observe(room.current)
    return () => watcher.disconnect()
  }, [])
  const letter = size * parseFloat(getComputedStyle(document.documentElement).fontSize) * 0.5
  const text = subtitleAt(lines, seconds, Math.min(Math.floor(width / letter), MOST_LETTERS))
  return (
    <div ref={room} className="flex w-[calc(100%-12rem)] justify-center">
      {text && (
        <p
          data-subtitle
          style={{ fontSize: `${size}rem` }}
          className="rounded-md bg-tag px-4 py-1.5 text-center leading-snug font-medium text-balance wrap-anywhere"
        >
          {text.split('\n').map((row, number) => (
            <span key={number} dir="auto" className="block">
              {row}
            </span>
          ))}
        </p>
      )}
    </div>
  )
}
