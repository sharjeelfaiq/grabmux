import { useEffect, useState } from 'react'
import type { HistoryList } from '@shared/api'
import { qualityName } from '@shared/quality'
import { FailedRow } from '@/components/failed-row'
import { MoreActions } from '@/components/more-actions'
import { PageLayout } from '@/components/page-layout'
import { SavedPicture } from '@/components/saved-picture'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { RadioChoices } from '@/components/ui/radio-choices'
import { useAgainStore } from '@shared/ui/again-store'
import { timeText } from '@shared/ui/date-text'
import { useAppStore } from '@shared/ui/app-store'
import { HISTORY_FILTERS, useCopied, useHistoryList } from '@shared/ui/history-list'
import { useHistoryStore } from '@shared/ui/history-store'

export function HistoryPage() {
  const { filter, show, problem, load, clear } = useHistoryStore()
  const { days, hasFailed, isLoaded, isEmpty } = useHistoryList()
  const openPage = useAppStore((state) => state.openPage)
  const [isAsking, setIsAsking] = useState(false)
  useEffect(() => {
    const reload = () => void load()
    reload()
    // Files may have been moved while another app was in front.
    window.addEventListener('focus', reload)
    return () => window.removeEventListener('focus', reload)
  }, [load])

  return (
    <PageLayout
      title="History"
      footer={
        isLoaded &&
        !isEmpty && (
          <div className="flex items-center gap-4">
            <p className="min-w-0 flex-1 text-muted-foreground">
              This list stays on this PC. Clearing it does not delete any video.
            </p>
            <Button onClick={() => setIsAsking(true)}>Clear history</Button>
          </div>
        )
      }
    >
      {problem && (
        <p role="alert" className="mb-4 text-destructive">
          {problem}
        </p>
      )}
      {hasFailed && (
        <div className="mb-3">
          <RadioChoices label="Show" choices={HISTORY_FILTERS} chosen={filter} onChange={show} />
        </div>
      )}
      {isLoaded && days.length === 0 && !isEmpty && <p>No saved videos in the list.</p>}
      {days.length > 0 && (
        <section aria-label="Videos in the history" className="space-y-5">
          {days.map(({ day, items }) => (
            <div key={items[0]!.key}>
              <h2 className="mb-2 text-sm font-semibold">{day}</h2>
              <ul
                aria-label={day}
                className="divide-y divide-border rounded-md border border-border bg-card"
              >
                {items.map((entry) =>
                  entry.kind === 'saved' ? (
                    <HistoryRow key={entry.key} item={entry.item} />
                  ) : (
                    <FailedRow key={entry.key} item={entry.item} />
                  ),
                )}
              </ul>
            </div>
          ))}
        </section>
      )}
      {isEmpty && (
        <div className="max-w-[56ch] space-y-3">
          <h2 className="text-[19px] font-semibold">No saved videos in the list</h2>
          <p>Videos that Grabmux saves from now on are listed here. The list stays on this PC.</p>
          <Button onClick={() => openPage('download')}>Go to Download</Button>
        </div>
      )}
      <OpenAnother />
      {isAsking && (
        <Dialog title="Clear the history?" onClose={() => setIsAsking(false)}>
          <p className="mt-2">
            The list becomes empty. Your videos stay in their folders and are not deleted.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button variant="default" onClick={() => setIsAsking(false)}>
              Keep history
            </Button>
            <Button
              onClick={() => {
                setIsAsking(false)
                void clear()
              }}
            >
              Clear history
            </Button>
          </div>
        </Dialog>
      )}
    </PageLayout>
  )
}

/** The page Download shows one video at a time. */
function OpenAnother() {
  const { asking, confirm, decline } = useAgainStore()
  if (!asking) return null
  return (
    <Dialog title="Open another video?" onClose={decline}>
      <p className="mt-2 wrap-anywhere">
        This is open on the Download page, and is not saved yet: {asking.other}
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="default" onClick={decline}>
          Keep it open
        </Button>
        <Button onClick={confirm}>Open the other video</Button>
      </div>
    </Dialog>
  )
}

/** Keeps the backslash of a drive, such as D:\. */
const folderOf = (file: string) => file.replace(/[^\\]+$/, '').replace(/(?<!:)\\$/, '')

function HistoryRow({ item }: { item: HistoryList[number] }) {
  const { open, remove } = useHistoryStore()
  const { open: downloadAgain, copyLink } = useAgainStore()
  const note = useCopied(item)
  const { id, videoId, title, quality, file, finishedAt, isMissing } = item
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5">
      <SavedPicture videoId={videoId} />
      <div className="min-w-0 flex-1 basis-48">
        <p className="line-clamp-2 font-semibold wrap-anywhere">{title}</p>
        <p className="text-muted-foreground">
          {timeText(finishedAt)}, {qualityName(quality)}
        </p>
        <p title={file} className="text-[13px] wrap-anywhere text-muted-foreground">
          {folderOf(file)}
        </p>
        {isMissing && (
          <p className="text-destructive">Missing: the file was moved, renamed or deleted.</p>
        )}
      </div>
      <div className="flex flex-wrap items-center">
        {!isMissing && (
          <Button
            className="mr-2"
            aria-label={`Open file: ${title}`}
            onClick={() => void open({ id, action: 'open' })}
          >
            Open file
          </Button>
        )}
        <Button
          variant="link"
          aria-label={`Download again: ${title}`}
          onClick={() => downloadAgain(videoId)}
        >
          Download again
        </Button>
        <MoreActions title={title}>
          {!isMissing && (
            <Button
              variant="link"
              aria-label={`Show in folder: ${title}`}
              onClick={() => void open({ id, action: 'show' })}
            >
              Show in folder
            </Button>
          )}
          <Button
            variant="link"
            aria-label={`Copy link: ${title}`}
            onClick={() => void copyLink(item)}
          >
            Copy link
          </Button>
          <Button
            variant="link"
            aria-label={`Remove from list: ${title}`}
            onClick={() => void remove(id)}
          >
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
