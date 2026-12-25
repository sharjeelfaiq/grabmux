import type { FailedList } from '@shared/api'
import { qualityName } from '@shared/quality'
import { timeText } from '@shared/ui/date-text'
import { useCopied, useFailedRow } from '@shared/ui/history-list'
import { LogButtons } from '@/components/failure-message'
import { MoreActions } from '@/components/more-actions'
import { SavedPicture } from '@/components/saved-picture'
import { Button } from '@/components/ui/button'

/** A download in the history that failed, with its reason. */
export function FailedRow({ item }: { item: FailedList[number] }) {
  const { reason, message, again, retry, copyLink, remove } = useFailedRow(item)
  const note = useCopied(item)
  const { title, log } = item
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5">
      <SavedPicture videoId={item.videoId} />
      <div className="min-w-0 flex-1 basis-48">
        <p className="line-clamp-2 font-semibold wrap-anywhere">{title}</p>
        <p className="text-muted-foreground">
          {timeText(item.failedAt)}, {qualityName(item.quality)}
        </p>
        <p className="text-destructive">{reason}</p>
        <p className="text-[13px] text-muted-foreground">{message}</p>
        {again && <p role="status">{again}</p>}
      </div>
      <div className="flex flex-wrap items-center">
        {!again && (
          <Button className="mr-2" aria-label={`Try again: ${title}`} onClick={retry}>
            Try again
          </Button>
        )}
        <MoreActions title={title}>
          <Button variant="link" aria-label={`Copy link: ${title}`} onClick={copyLink}>
            Copy link
          </Button>
          {log && <LogButtons log={log} title={title} />}
          <Button variant="link" aria-label={`Remove from list: ${title}`} onClick={remove}>
            Remove
          </Button>
        </MoreActions>
      </div>
      {note && (
        <p role="status" className="w-full text-right text-muted-foreground">
          {note}
        </p>
      )}
    </li>
  )
}
