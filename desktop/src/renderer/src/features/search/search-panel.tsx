import type { ListEntry } from '@shared/api'
import { canBeSaved } from '@shared/ui/lists/list-store'
import { useResultFacts, useSearchStore, useSearchTexts } from '@shared/ui/search/search-store'
import { FailureMessage } from '@/features/problems/failure-message'
import { closePanel, Footer, Simple } from '@/features/video/panel-parts'
import { AddLinksButton, UsualQuality } from '@/features/sites/several-links'
import { SoftPicture } from '@/ui/soft-picture'
import { BLOCK, ROW } from '@/ui/block'
import { Button } from '@/ui/button'
import { Tick } from '@/ui/choice'

/** What YouTube found for the words in the field. */
export function SearchPanel() {
  const { words, results, failure, more } = useSearchStore()
  const { links, status, canAskMore, end } = useSearchTexts()
  const again = () => void more()
  return (
    <Simple
      title={`Results for ${words}`}
      isWaiting={status !== null}
      footer={
        links.length > 0 && (
          <Footer note={<UsualQuality />}>
            <AddLinksButton found={{ links }} />
          </Footer>
        )
      }
    >
      {results.length > 0 && (
        <>
          <p className="text-muted-foreground">
            Press a result to open it, or tick videos for the queue.
          </p>
          <ul aria-label="Results" className={`shrink-0 ${BLOCK}`}>
            {results.map((entry) => (
              <Result key={entry.id} entry={entry} />
            ))}
          </ul>
        </>
      )}
      {failure && (
        <FailureMessage
          failure={failure}
          onTryAgain={again}
          onReadAgain={again}
          onAnotherLink={closePanel}
        />
      )}
      {(status ?? end) && (
        <p role="status" className="text-muted-foreground">
          {status ?? end}
        </p>
      )}
      {canAskMore && (
        <div>
          <Button onClick={again}>Show more results</Button>
        </div>
      )}
    </Simple>
  )
}

function Result({ entry }: { entry: ListEntry }) {
  const { ticked, tick, open } = useSearchStore()
  const facts = useResultFacts(entry)
  const { id, title, thumbnailUrl } = entry
  return (
    <li className={`on-row flex items-center gap-1.5 py-1.5 pr-1.5 pl-4 ${ROW}`}>
      {canBeSaved(entry) ? (
        <label className="group/row cursor-pointer p-0.5">
          <span className="sr-only">For the queue: {title}</span>
          <Tick checked={ticked.has(id)} onChange={(isWanted) => tick(id, isWanted)} />
        </label>
      ) : (
        <span className="w-6 shrink-0" />
      )}
      <button
        type="button"
        className="flex min-w-0 flex-1 items-center gap-3 rounded-md p-1.5 text-left hover:bg-muted"
        onClick={() => open(entry)}
      >
        <span className="aspect-video w-28 shrink-0 overflow-hidden rounded-md bg-muted">
          {thumbnailUrl && <SoftPicture src={thumbnailUrl} className="object-cover" />}
        </span>
        <span className="min-w-0 flex-1 leading-snug">
          <span className="line-clamp-2 font-semibold wrap-anywhere">{title}</span>
          <span className="line-clamp-2 text-sm text-muted-foreground">{facts}</span>
        </span>
      </button>
    </li>
  )
}
