import { usePlannedList, type PlannedRow } from '@shared/ui/live/planned-list'
import { RowBox } from '@/ui/rows/block'
import { Button } from '@/ui/button'
import { Moving } from '@/ui/moving'
import { Title } from '@/ui/title'

/** Streams and premieres that have not started yet. */
export function PlannedVideos() {
  const { rows, note } = usePlannedList()
  return (
    <>
      {note && (
        <RowBox>
          <p className="text-sm text-muted-foreground">{note}</p>
        </RowBox>
      )}
      <Moving as="ul" isClear className="flex flex-col gap-0.5">
        {rows.map((row) => (
          <Row key={row.videoId} {...row} />
        ))}
      </Moving>
    </>
  )
}

const Row = ({ title, state, next, open, remove, removeLabel }: PlannedRow) => (
  <RowBox as="li" className="flex flex-wrap items-center gap-x-4 gap-y-2">
    <div className="min-w-0 flex-1 basis-60">
      <Title className="line-clamp-2 font-semibold wrap-anywhere">{title}</Title>
      <div role="status">
        <p>{state}</p>
        <p className="text-muted-foreground">{next}</p>
      </div>
    </div>
    <div className="-ml-3 flex flex-wrap">
      {open && (
        <Button variant="plain" aria-label={`Open: ${title}`} onClick={open}>
          Open
        </Button>
      )}
      <Button variant="plain" aria-label={`${removeLabel}: ${title}`} onClick={remove}>
        {removeLabel}
      </Button>
    </div>
  </RowBox>
)
