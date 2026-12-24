import { formatBytes } from '@shared/format-bytes'
import { qualityName } from '@shared/quality'
import { Button } from '@/components/ui/button'
import { useDownloadStore } from '@shared/ui/download-store'
import { useQueueStore } from '@shared/ui/queue-store'
import { useUnfinishedStore } from '@shared/ui/unfinished-store'

/** Downloads that a restart, a crash or a lost connection stopped before the end. */
export function UnfinishedDownloads() {
  const { items, problem, goOn, remove } = useUnfinishedStore()
  const isDownloading = useDownloadStore(({ download }) => download.status === 'running')
  const isQueueRunning = useQueueStore(({ queue }) => queue?.isRunning === true)
  const isBusy = isDownloading || isQueueRunning
  if (items.length === 0 && !problem) return null
  return (
    <section aria-labelledby="unfinished" className="mt-9">
      <h2 id="unfinished" className="font-semibold">
        Unfinished downloads
      </h2>
      {isBusy && (
        <p className="text-muted-foreground">
          You can continue these when the current download has ended.
        </p>
      )}
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
      {items.length > 0 && (
        <ul className="mt-2 divide-y divide-border rounded-md border border-border bg-card">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <div className="min-w-0 flex-1 basis-72">
                <p className="line-clamp-2 font-semibold wrap-anywhere">{item.title}</p>
                <p className="text-muted-foreground">
                  {qualityName(item.quality)}, {formatBytes(item.bytes)} on this PC
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  aria-label={`Continue: ${item.title}`}
                  disabled={isBusy}
                  onClick={() => void goOn(item)}
                >
                  Continue
                </Button>
                <Button
                  aria-label={`Delete files: ${item.title}`}
                  onClick={() => void remove(item.id)}
                >
                  Delete files
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
