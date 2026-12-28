import { countNew, useKeepList, useKeptLists } from '@shared/ui/lists/kept-lists'
import { useKeptStore } from '@shared/ui/lists/kept-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { FailureMessage } from '@/components/failure-message'
import { Button } from '@/components/ui/button'
import { Moving } from '@/components/ui/moving'

type Row = ReturnType<typeof useKeptLists>['rows'][number]

/** Playlists and channels that the user keeps, with what is new in them. */
export function KeptLists() {
  const { rows, progress } = useKeptLists()
  const { looking, failure, problem, look, lookOn, stop } = useKeptStore()
  return (
    <>
      {(looking ?? rows.length > 1) && (
        <div className="flex flex-wrap items-center gap-3">
          {looking ? (
            <Button onClick={stop}>Stop looking</Button>
          ) : (
            <Button onClick={() => void look()}>Look for new videos in all</Button>
          )}
          {progress && (
            <p role="status" className="text-muted-foreground">
              {progress}
            </p>
          )}
        </div>
      )}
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
      <Moving as="ul" aria-label="Lists you keep" className="divide-y divide-border">
        {rows.map((row) => (
          <KeptRow key={row.list.id} row={row} />
        ))}
      </Moving>
    </>
  )
}

function KeptRow({ row }: { row: Row }) {
  const { list, name, facts, status, isProblem, isLooking, following, pause: pauseName } = row
  const { looking, look, change, pause } = useKeptStore()
  const showNew = useVideoStore((state) => state.showNew)
  return (
    <li className="space-y-1 py-3">
      <div className="text-sm">
        <p className="line-clamp-2 text-[15px] font-semibold wrap-anywhere">{name}</p>
        <p className="text-muted-foreground wrap-anywhere">{facts}</p>
        <p className={isProblem ? 'text-destructive' : 'text-muted-foreground'}>{status}</p>
        {following && !isLooking && <p>{following}</p>}
      </div>
      <div className="-ml-2 flex flex-wrap">
        {list.found > 0 && (
          <Button
            variant="plain"
            aria-label={`Show ${countNew(list.found)}: ${name}`}
            disabled={looking !== null}
            onClick={() => showNew(list)}
          >
            Show {countNew(list.found)}
          </Button>
        )}
        <Button
          variant="plain"
          aria-label={`${row.look}: ${name}`}
          disabled={looking !== null}
          onClick={() => void look([list.id])}
        >
          {row.look}
        </Button>
        {pauseName && (
          <Button
            variant="plain"
            aria-label={`${pauseName}: ${name}`}
            onClick={() => void pause(list.id, !list.follow?.isPaused)}
          >
            {pauseName}
          </Button>
        )}
        <Button variant="plain" aria-label={`Change: ${name}`} onClick={() => change(list)}>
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
      <div className="space-y-1">
        <p className="text-sm text-muted-foreground">{text}</p>
        <Button variant="plain" className="-ml-2" onClick={() => void skip()}>
          Do not show these again
        </Button>
      </div>
    )
  }
  if (!isOffered) return null
  return (
    <div className="space-y-1">
      <p role={isKept ? 'status' : undefined} className="text-sm text-muted-foreground">
        {text}
      </p>
      {!isKept && (
        <Button variant="plain" className="-ml-2" disabled={!canKeep} onClick={() => void keep()}>
          Keep this list
        </Button>
      )}
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
    </div>
  )
}
