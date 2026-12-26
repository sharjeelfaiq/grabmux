import { formatBytes } from '@shared/format-bytes'
import { qualityName } from '@shared/quality'
import { Button } from '@/components/ui/button'
import { Moving } from '@/components/ui/moving'
import { useIsDownloading } from '@shared/ui/running-now'
import { useUnfinishedStore } from '@shared/ui/unfinished-store'

/** Downloads that a restart, a crash or a lost connection stopped before the end. */
export function UnfinishedDownloads() {
  const { items, problem, goOn, saveRecording, remove } = useUnfinishedStore()
  const isBusy = useIsDownloading()
  if (items.length === 0 && !problem) return null
  return (
    <section aria-labelledby="unfinished" className="space-y-2">
      <h2 id="unfinished" className="text-[22px] leading-tight font-bold">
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
        <Moving as="ul" className="divide-y divide-border border-y border-border">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              <div className="min-w-0 flex-1 basis-72">
                <p className="line-clamp-2 font-semibold wrap-anywhere">{item.title}</p>
                <p className="text-muted-foreground">
                  {qualityName(item.quality)}, {formatBytes(item.bytes)} on this PC
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  aria-label={`${item.isRecording ? 'Save recording' : 'Continue'}: ${item.title}`}
                  disabled={isBusy}
                  onClick={() => void (item.isRecording ? saveRecording(item) : goOn(item))}
                >
                  {item.isRecording ? 'Save recording' : 'Continue'}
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
        </Moving>
      )}
    </section>
  )
}
