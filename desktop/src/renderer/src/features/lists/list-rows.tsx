import { useState } from 'react'
import type { ListEntry } from '@shared/api'
import { formatDuration } from '@shared/common/format-duration'
import type { PlacedEntry } from '@shared/facts/lists/list-filter'
import { hasPicture, listProblem } from '@shared/ui/lists/list-texts'
import { useSavedMark } from '@shared/ui/saved/saved-before'
import { useSavedPicture } from '@/ui/picture'
import { ROW as ROW_BOX } from '@/ui/rows/block'
import { TickRow } from '@/ui/choice'
import { VideoParts } from '@/ui/rows/video-parts'
import { cn } from '@/lib/utils'

/** With the gap of 2 below it. */
const ROW = 82
/** So many rows are ready above and below those in view. */
const SPARE = 8

interface ListRowsProps {
  videos: readonly PlacedEntry[]
  ticked: ReadonlySet<string>
  onTick: (id: string, isWanted: boolean) => void
  /** For a playlist that stands in place of a video. */
  onOpen: (link: string) => void
}

/** Draws only the rows near those in view, because a playlist can have thousands. */
export function ListRows({ videos, ticked, onTick, onOpen }: ListRowsProps) {
  const [view, setView] = useState({ top: 0, height: 640 })
  const first = Math.max(0, Math.floor(view.top / ROW) - SPARE)
  const end = Math.ceil((view.top + view.height) / ROW) + SPARE
  return (
    <div
      ref={(box) => {
        if (!box) return
        const watch = new ResizeObserver(() =>
          setView(({ top }) => ({ top, height: box.clientHeight })),
        )
        watch.observe(box)
        return () => watch.disconnect()
      }}
      tabIndex={-1}
      onScroll={({ currentTarget: { scrollTop, clientHeight } }) =>
        setView({ top: scrollTop, height: clientHeight })
      }
      className="-mr-2.5 min-h-52 flex-1 overflow-auto [scrollbar-gutter:stable] low:mr-0 low:h-[60vh] low:min-h-0 low:flex-none slim:-mr-1.5 slim:low:mr-0"
    >
      <ul
        aria-label={videos[0]?.entry.list ? 'Playlists of the channel' : 'Videos of the list'}
        className="relative"
        style={{ height: videos.length * ROW }}
      >
        {videos.slice(first, end).map(({ entry, place }, index) => {
          const row = first + index
          return (
            <li
              key={row}
              aria-setsize={videos.length}
              aria-posinset={row + 1}
              // Only the ends of the whole list are round, like those of a block.
              className={cn(
                'absolute inset-x-0 overflow-clip',
                row === 0 && 'rounded-t-lg',
                row === videos.length - 1 && 'rounded-b-lg',
              )}
              style={{ top: row * ROW, height: ROW - 2 }}
            >
              <Row
                entry={entry}
                place={place}
                isTicked={ticked.has(entry.id)}
                onTick={(isWanted) => onTick(entry.id, isWanted)}
                onOpen={onOpen}
              />
            </li>
          )
        })}
      </ul>
    </div>
  )
}

interface RowProps {
  entry: ListEntry
  place: number
  isTicked: boolean
  onTick: (isWanted: boolean) => void
  onOpen: (link: string) => void
}

function Row({ entry, place, isTicked, onTick, onOpen }: RowProps) {
  const { title, durationSeconds, thumbnailUrl, problem, list } = entry
  const mark = useSavedMark(entry.id)
  const kept = useSavedPicture(thumbnailUrl || problem ? null : entry.id)
  const address = thumbnailUrl ?? kept
  if (problem) {
    return (
      <p className={`flex h-full items-center gap-3 pr-4 pl-12 text-muted-foreground ${ROW_BOX}`}>
        <span className="min-w-0 flex-1 truncate">
          {place}. {title ?? 'Video without a name'}
        </span>
        <span className="shrink-0">{listProblem(problem)}</span>
      </p>
    )
  }
  const picture = hasPicture(entry.id) ? address : undefined
  if (list) {
    return (
      <button
        type="button"
        className={`flex size-full items-center gap-3 px-4 hover:bg-muted-hover ${ROW_BOX}`}
        onClick={() => onOpen(list)}
      >
        <VideoParts picture={picture} title={title ?? ''} />
      </button>
    )
  }
  return (
    <TickRow className="h-full" checked={isTicked} onChange={onTick}>
      <VideoParts
        picture={picture}
        title={`${place}. ${title}`}
        facts={[durationSeconds !== null && formatDuration(durationSeconds), mark]
          .filter(Boolean)
          .join(', ')}
      />
    </TickRow>
  )
}
