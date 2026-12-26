import { usePlannedList, type PlannedRow } from '@shared/ui/planned-list'
import { Button } from '@/components/ui/button'
import { Moving } from '@/components/ui/moving'

/** Streams and premieres that have not started yet. */
export function PlannedVideos() {
  const { rows, note } = usePlannedList()
  if (rows.length === 0) return null
  return (
    <section aria-labelledby="planned" className="space-y-2">
      <h2 id="planned" className="text-[22px] leading-tight font-bold">
        Planned
      </h2>
      {note && <p className="max-w-[70ch] text-muted-foreground">{note}</p>}
      <Moving as="ul" className="divide-y divide-border border-y border-border">
        {rows.map((row) => (
          <Row key={row.videoId} {...row} />
        ))}
      </Moving>
    </section>
  )
}

const Row = ({ title, state, next, open, remove, removeLabel }: PlannedRow) => (
  <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
    <div className="min-w-0 flex-1 basis-72">
      <p className="line-clamp-2 font-semibold wrap-anywhere">{title}</p>
      <div role="status">
        <p>{state}</p>
        <p className="text-muted-foreground">{next}</p>
      </div>
    </div>
    <div className="flex flex-wrap gap-2">
      {open && (
        <Button aria-label={`Open: ${title}`} onClick={open}>
          Open
        </Button>
      )}
      <Button aria-label={`${removeLabel}: ${title}`} onClick={remove}>
        {removeLabel}
      </Button>
    </div>
  </li>
)
