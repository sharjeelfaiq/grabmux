import { usePlannedList, type PlannedRow } from '@shared/ui/live/planned-list'
import { Button } from '@/components/ui/button'
import { Moving } from '@/components/ui/moving'

/** Streams and premieres that have not started yet. */
export function PlannedVideos() {
  const { rows, note } = usePlannedList()
  return (
    <>
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
      <Moving as="ul" className="divide-y divide-border">
        {rows.map((row) => (
          <Row key={row.videoId} {...row} />
        ))}
      </Moving>
    </>
  )
}

const Row = ({ title, state, next, open, remove, removeLabel }: PlannedRow) => (
  <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
    <div className="min-w-0 flex-1 basis-60">
      <p className="line-clamp-2 font-semibold wrap-anywhere">{title}</p>
      <div role="status">
        <p>{state}</p>
        <p className="text-muted-foreground">{next}</p>
      </div>
    </div>
    <div className="-ml-2 flex flex-wrap">
      {open && (
        <Button variant="plain" aria-label={`Open: ${title}`} onClick={open}>
          Open
        </Button>
      )}
      <Button variant="plain" aria-label={`${removeLabel}: ${title}`} onClick={remove}>
        {removeLabel}
      </Button>
    </div>
  </li>
)
