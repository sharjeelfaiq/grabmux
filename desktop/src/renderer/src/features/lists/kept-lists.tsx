import { FOLLOWING, FOLLOWING_EMPTY, LOOK_FOR_NEW } from '@shared/ui/lists/follow-texts'
import { countNew, useKeepList, useKeptLists } from '@shared/ui/lists/kept-lists'
import { useKeptStore } from '@shared/ui/lists/kept-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { FailureMessage } from '@/features/problems/failure-message'
import { RowBox } from '@/ui/block'
import { Button } from '@/ui/button'
import { Moving } from '@/ui/moving'

type Row = ReturnType<typeof useKeptLists>['rows'][number]

/** Playlists and channels that the user follows, with what is new in them. */
export function KeptLists() {
  const { rows, progress } = useKeptLists()
  const { looking, failure, problem, look, lookOn, stop } = useKeptStore()
  const hasLook = looking ?? rows.length > 1
  if (rows.length === 0)
    return (
      <RowBox>
        <p className="text-muted-foreground">{FOLLOWING_EMPTY}</p>
      </RowBox>
    )
  return (
    <>
      {(hasLook || failure || problem) && (
        <RowBox className="space-y-3">
          {hasLook && (
            <div className="flex flex-wrap items-center gap-3">
              {looking ? (
                <Button onClick={stop}>Stop looking</Button>
              ) : (
                <Button onClick={() => void look()}>{LOOK_FOR_NEW} in all</Button>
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
        </RowBox>
      )}
      <Moving as="ul" isClear aria-label={FOLLOWING} className="flex flex-col gap-0.5">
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
    <RowBox as="li" className="space-y-1">
      <div className="text-sm">
        <p className="line-clamp-2 text-base font-semibold wrap-anywhere">{name}</p>
        <p className="text-muted-foreground wrap-anywhere">{facts}</p>
        <p className={isProblem ? 'text-destructive' : 'text-muted-foreground'}>{status}</p>
        {following && !isLooking && <p>{following}</p>}
      </div>
      <div className="-ml-3 flex flex-wrap">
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
          aria-label={`${LOOK_FOR_NEW}: ${name}`}
          disabled={looking !== null}
          onClick={() => void look([list.id])}
        >
          {LOOK_FOR_NEW}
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
    </RowBox>
  )
}

/** Offers to follow the list that is open, or leaves out the new videos that are shown. */
export function KeepList() {
  const { isOffered, isKept, canKeep, name, begin, text, skip } = useKeepList()
  if (!skip && !isOffered) return null
  return (
    <div className="space-y-1">
      <p role={isKept ? 'status' : undefined} className="text-sm text-muted-foreground">
        {text}
      </p>
      {skip ? (
        <Button variant="plain" className="-ml-3" onClick={() => void skip()}>
          Do not show these again
        </Button>
      ) : (
        !isKept && (
          <Button variant="plain" className="-ml-3" disabled={!canKeep} onClick={begin}>
            {name}
          </Button>
        )
      )}
    </div>
  )
}
