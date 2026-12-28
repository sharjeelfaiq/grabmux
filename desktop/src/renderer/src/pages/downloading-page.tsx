import { useEffect, useRef } from 'react'
import type { QueueState } from '@shared/api'
import { LastDownload } from '@/components/last-download'
import { NextList, QueueNotices } from '@/components/next-list'
import { DownloadingNow } from '@/components/now'
import { OtherLists, useOtherLists } from '@/components/other-lists'
import { Moving } from '@/components/ui/moving'
import { PAGE } from '@/components/ui/page'
import { useDownloadStore } from '@shared/ui/downloads/download-store'
import { onStarted, useHome, useIsQuiet } from '@shared/ui/app/home'

/** What is being saved and what became of the last one, and beside it what waits. */
export function DownloadingPage({ queue }: { queue: QueueState | null }) {
  const page = useRef<Moving>(null)
  const { hasNow, hasNext } = useHome()
  const isQuiet = useIsQuiet()
  const hasLast = useDownloadStore(
    ({ download: { status, ...about } }) =>
      status === 'finished' || status === 'failed' || ('note' in about && Boolean(about.note)),
  )
  const lists = useOtherLists()
  useEffect(() => onStarted(() => void page.current?.element.current?.scrollTo({ top: 0 })), [])
  const hasLeft = hasNow || hasLast
  const hasRight = hasNext || lists.length > 0
  return (
    <Moving as="main" ref={page} className={PAGE}>
      <h1 className="sr-only">Downloading</h1>
      {queue && <QueueNotices queue={queue} />}
      <Moving
        as="div"
        order={`${hasLeft} ${hasRight}`}
        className={
          hasLeft && hasRight
            ? 'grid max-w-350 items-start gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]'
            : 'max-w-180 space-y-8'
        }
      >
        {hasLeft && (
          <div className="min-w-0 space-y-8">
            <DownloadingNow />
            <LastDownload />
          </div>
        )}
        {isQuiet && !hasLast && (
          <p className="pt-2 text-muted-foreground">
            Nothing is being saved. Copy a link and press Paste.
          </p>
        )}
        {hasRight && (
          <div className="min-w-0 space-y-6">
            {queue && <NextList queue={queue} />}
            <OtherLists lists={lists} />
          </div>
        )}
      </Moving>
    </Moving>
  )
}
