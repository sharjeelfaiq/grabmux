import { useEffect } from 'react'
import { SavedPicture } from '@/components/saved-picture'
import { Button } from '@/components/ui/button'
import { dateText } from '@shared/ui/date-text'
import { useHistoryStore } from '@shared/ui/history-store'

const SHOWN = 3

/** The newest videos that are still where they were saved. */
export function SavedLast() {
  const { items, problem, load, open } = useHistoryStore()
  useEffect(() => void load(), [load])
  const newest = items?.filter(({ isMissing }) => !isMissing).slice(0, SHOWN) ?? []
  if (newest.length === 0) return null
  return (
    <section aria-labelledby="saved-last" className="mt-9">
      <h2 id="saved-last" className="text-sm font-semibold">
        Saved last
      </h2>
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
      <ul className="mt-2 divide-y divide-border border-t border-border">
        {newest.map(({ id, videoId, title, finishedAt }) => (
          <li key={id} className="flex items-center gap-4 py-2">
            <SavedPicture videoId={videoId} className="md:w-22" />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 font-semibold wrap-anywhere">{title}</p>
              <p className="text-muted-foreground">{dateText(finishedAt)}</p>
            </div>
            <Button
              variant="link"
              className="-mr-2"
              aria-label={`Open file: ${title}`}
              onClick={() => void open({ id, action: 'open' })}
            >
              Open file
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
