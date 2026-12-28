import { formatBytes } from '@shared/common/format-bytes'
import { qualityName } from '@shared/facts/video/quality'
import { Button } from '@/components/ui/button'
import { Moving } from '@/components/ui/moving'
import { useIsDownloading } from '@shared/ui/downloads/running-now'
import { useUnfinishedStore } from '@shared/ui/downloads/unfinished-store'

/** Downloads that a restart, a crash or a lost connection stopped before the end. */
export function UnfinishedDownloads() {
  const { items, problem, goOn, saveRecording, remove } = useUnfinishedStore()
  const isBusy = useIsDownloading()
  return (
    <>
      {isBusy && (
        <p className="text-sm text-muted-foreground">
          You can continue these when the current download has ended.
        </p>
      )}
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
      {items.length > 0 && (
        <Moving as="ul" className="divide-y divide-border">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              <div className="min-w-0 flex-1 basis-60">
                <p className="line-clamp-2 font-semibold wrap-anywhere">{item.title}</p>
                <p className="text-muted-foreground">
                  {qualityName(item.quality)}, {formatBytes(item.bytes)} on this PC
                </p>
              </div>
              <div className="-ml-2 flex flex-wrap">
                <Button
                  variant="plain"
                  aria-label={`${item.isRecording ? 'Save recording' : 'Continue'}: ${item.title}`}
                  disabled={isBusy}
                  onClick={() => void (item.isRecording ? saveRecording(item) : goOn(item))}
                >
                  {item.isRecording ? 'Save recording' : 'Continue'}
                </Button>
                <Button
                  variant="plain"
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
    </>
  )
}
