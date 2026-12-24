import { useEffect, useState } from 'react'
import type { HistoryList } from '@shared/api'
import { qualityName } from '@shared/quality'
import { PageLayout } from '@/components/page-layout'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { dateText } from '@/lib/date-text'
import { useAppStore } from '@/store/app-store'
import { useHistoryStore } from '@/store/history-store'

export function HistoryPage() {
  const { items, problem, load, clear } = useHistoryStore()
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
        items &&
        items.length > 0 && (
          <>
            <p className="min-w-0 flex-1 text-muted-foreground">
              This list stays on this PC. Clearing it does not delete any video.
            </p>
            <Button onClick={() => setIsAsking(true)}>Clear history</Button>
          </>
        )
      }
    >
      {problem && (
        <p role="alert" className="mb-4 text-destructive">
          {problem}
        </p>
      )}
      {items && items.length > 0 && (
        <ul
          aria-label="Saved videos"
          className="divide-y divide-border rounded-md border border-border bg-card"
        >
          {items.map((item) => (
            <HistoryRow key={item.id} item={item} />
          ))}
        </ul>
      )}
      {items?.length === 0 && (
        <div className="max-w-[56ch] space-y-3 md:pt-8">
          <h2 className="font-display text-[26px] leading-tight font-semibold">
            No saved videos in the list
          </h2>
          <p>Videos that Grabmux saves from now on are listed here. The list stays on this PC.</p>
          <Button onClick={() => openPage('download')}>Go to Download</Button>
        </div>
      )}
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

/** Keeps the backslash of a drive, such as D:\. */
const folderOf = (file: string) => file.replace(/[^\\]+$/, '').replace(/(?<!:)\\$/, '')

function HistoryRow({ item }: { item: HistoryList[number] }) {
  const { open, remove } = useHistoryStore()
  const { id, title, quality, file, finishedAt, isMissing } = item
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <div className="min-w-0 flex-1 basis-80">
        <p className="line-clamp-2 font-semibold wrap-anywhere">{title}</p>
        <p className="text-muted-foreground">
          {dateText(finishedAt)}, {qualityName(quality)}
        </p>
        <p title={file} className="text-[13px] wrap-anywhere text-muted-foreground">
          {folderOf(file)}
        </p>
        {isMissing && (
          <p className="text-destructive">Missing: the file was moved, renamed or deleted.</p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {!isMissing && (
          <>
            <Button
              aria-label={`Open file: ${title}`}
              onClick={() => void open({ id, action: 'open' })}
            >
              Open file
            </Button>
            <Button
              aria-label={`Show in folder: ${title}`}
              onClick={() => void open({ id, action: 'show' })}
            >
              Show in folder
            </Button>
          </>
        )}
        <Button
          variant="link"
          aria-label={`Remove from list: ${title}`}
          onClick={() => void remove(id)}
        >
          Remove
        </Button>
      </div>
    </li>
  )
}
