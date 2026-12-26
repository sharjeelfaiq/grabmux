import { useState } from 'react'
import { countNew, useKeepList, useKeptLists } from '@shared/ui/kept-lists'
import { useKeptStore } from '@shared/ui/kept-store'
import { useVideoStore } from '@shared/ui/video-store'
import { FailureMessage } from '@/components/failure-message'
import { Button } from '@/components/ui/button'
import { Moving } from '@/components/ui/moving'

type Row = ReturnType<typeof useKeptLists>['rows'][number]

/** Playlists and channels that the user keeps, with what is new in them. */
export function KeptLists() {
  const { rows, news, progress } = useKeptLists()
  const { looking, failure, problem, look, lookOn, stop } = useKeptStore()
  const [isOpen, setIsOpen] = useState(false)
  if (rows.length === 0) return null
  const shown = isOpen ? rows : news
  return (
    <section aria-labelledby="kept" className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id="kept" className="text-[22px] leading-tight font-bold">
          Lists you keep
        </h2>
        <div className="flex items-center gap-3">
          {progress && (
            <p role="status" className="text-muted-foreground">
              {progress}
            </p>
          )}
          {looking ? (
            <Button onClick={stop}>Stop looking</Button>
          ) : (
            rows.length > 1 && (
              <Button onClick={() => void look()}>Look for new videos in all</Button>
            )
          )}
        </div>
      </div>
      {failure && (
        <FailureMessage
          failure={failure}
          onTryAgain={() => void lookOn()}
          onReadAgain={() => void lookOn()}
          onAnotherLink={() => document.getElementById('link')?.focus()}
        />
      )}
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
      {shown.length > 0 && (
        <Moving
          as="ul"
          aria-label="Lists you keep"
          className="divide-y divide-border border-y border-border"
        >
          {shown.map((row) => (
            <KeptRow key={row.list.id} row={row} />
          ))}
        </Moving>
      )}
      {rows.length > news.length && (
        <Button aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
          {isOpen ? 'Show only lists with news' : `Show all ${rows.length} lists`}
        </Button>
      )}
    </section>
  )
}

function KeptRow({ row }: { row: Row }) {
  const { list, name, facts, status, isProblem } = row
  const { looking, look, change } = useKeptStore()
  const showNew = useVideoStore((state) => state.showNew)
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <div className="min-w-0 flex-1 basis-72">
        <p className="line-clamp-2 font-semibold wrap-anywhere">{name}</p>
        <p className="text-muted-foreground wrap-anywhere">{facts}</p>
        <p className={isProblem ? 'text-destructive' : 'text-muted-foreground'}>{status}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {list.found > 0 && (
          <Button
            variant="default"
            aria-label={`Show ${countNew(list.found)}: ${name}`}
            disabled={looking !== null}
            onClick={() => showNew(list)}
          >
            Show {countNew(list.found)}
          </Button>
        )}
        <Button
          aria-label={`Look for new videos: ${name}`}
          disabled={looking !== null}
          onClick={() => void look([list.id])}
        >
          {list.found > 0 ? 'Look again' : 'Look for new videos'}
        </Button>
        <Button aria-label={`Change: ${name}`} onClick={() => change(list)}>
          Change
        </Button>
      </div>
    </li>
  )
}

/** Keeps the list that is open, or leaves out the new videos that are shown. */
export function KeepList() {
  const { isOffered, isKept, canKeep, keep, problem, text, skip } = useKeepList()
  if (skip) {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="min-w-0 flex-1 basis-60 text-sm text-muted-foreground">{text}</p>
        <Button onClick={() => void skip()}>Do not show these again</Button>
      </div>
    )
  }
  if (!isOffered) return null
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p
        role={isKept ? 'status' : undefined}
        className="min-w-0 flex-1 basis-60 text-sm text-muted-foreground"
      >
        {text}
      </p>
      {!isKept && (
        <Button disabled={!canKeep} onClick={() => void keep()}>
          Keep this list
        </Button>
      )}
      {problem && (
        <p role="alert" className="w-full text-destructive">
          {problem}
        </p>
      )}
    </div>
  )
}
