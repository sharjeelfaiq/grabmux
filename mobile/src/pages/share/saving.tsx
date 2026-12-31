import { useDownloadStore, type RunningDownload } from '@shared/ui/downloads/download-store'
import { percentOf } from '@shared/ui/downloads/progress-text'
import { useRunningNow } from '@shared/ui/downloads/running-now'
import { wayToOpen } from '@shared/ui/listen/listen-view'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useState, type ReactNode } from 'react'
import { View } from 'react-native'
import { share } from '../../features/saved/share'
import { Button } from '../../ui/button'
import { Alert, Status } from '../../ui/text'
import { FillingButton } from './filling-button'
import { openWholeApp, useShareStore } from './share-store'

const GOES_ON = 'It goes on when you close this. Grabmux tells you when it is saved.'

/** The same place after the press. The choices have gone, and the button fills up. */
export function Saving({ videoId, onClose }: { videoId: string | null; onClose: () => void }) {
  const { download } = useDownloadStore()
  const now = useRunningNow()
  if (now?.from === 'download' && now.download.video.id === videoId) {
    return <Running download={now.download} />
  }
  if ('video' in download && download.video.id === videoId) {
    if (download.status === 'finished') {
      const { jobId, file } = download
      const open = () => grabmux.openDownload({ jobId, action: 'open' })
      return <Saved {...{ file, open, onClose }} />
    }
    if (download.status === 'failed') return <Failed />
  }
  if (now?.from === 'queue' && now.item.videoId === videoId) {
    return (
      <Row note={GOES_ON}>
        <FillingButton percent={percentOf(now.progress)} />
      </Row>
    )
  }
  return <FromQueue videoId={videoId} onClose={onClose} />
}

function Running({ download }: { download: RunningDownload }) {
  const { cancel, goBack } = useDownloadStore()
  return (
    <Row note={GOES_ON}>
      <FillingButton percent={percentOf(download.progress)} />
      <Button
        variant="plain"
        disabled={download.isStopping}
        // Then the video can be chosen again.
        onPress={() => void cancel(false).then(goBack)}
      >
        Undo
      </Button>
    </Row>
  )
}

const Failed = () => (
  <Row note="It was not saved. Grabmux shows why, and what you can do.">
    <OpenGrabmux />
  </Row>
)

interface SavedProps {
  file: string
  /** In another app. Answers with a problem or null. */
  open: () => Promise<string | null>
  onClose: () => void
}

function Saved({ file, open, onClose }: SavedProps) {
  const [problem, setProblem] = useState<string | null>(null)
  const item = useHistoryStore(({ items }) => items?.find((item) => item.file === file))
  const way = item?.bytes ? wayToOpen(item) : null
  const openFile = async () => {
    const problem = await open()
    setProblem(problem)
    if (!problem) onClose()
  }
  const openHere = async () => {
    if (await openWholeApp()) way?.run()
  }
  return (
    <Row note={problem ? <Alert>{problem}</Alert> : 'Saved and checked'}>
      <Button
        variant="default"
        isLarge
        style={{ flex: 1 }}
        onPress={() => void (way ? openHere() : openFile())}
      >
        {way?.name ?? 'Open file'}
      </Button>
      <Button isLarge onPress={() => void share(file).then(setProblem)}>
        Share
      </Button>
    </Row>
  )
}

/** The queue saves it, or will. It forgets what it has saved, so only the history knows of that. */
function FromQueue({ videoId, onClose }: { videoId: string | null; onClose: () => void }) {
  const since = useShareStore((state) => state.since)
  const item = useQueueStore(({ queue }) => queue?.items.findLast((one) => one.videoId === videoId))
  const saved = useHistoryStore(({ items }) =>
    items?.find((one) => one.videoId === videoId && one.finishedAt >= since),
  )
  if (item?.state === 'failed') return <Failed />
  if (saved && item?.state !== 'waiting') {
    const { id, file } = saved
    const open = () => grabmux.openFromHistory({ id, action: 'open' })
    return <Saved {...{ file, open, onClose }} />
  }
  const waits = item?.state === 'waiting' && !item.isStarted
  return (
    <Row
      note={
        waits
          ? 'It waits in the queue until you start it in Grabmux.'
          : `Added to the queue. ${GOES_ON}`
      }
    >
      <Button isLarge style={{ flex: 1 }} onPress={onClose}>
        Close
      </Button>
      {waits && <OpenGrabmux />}
    </Row>
  )
}

export const OpenGrabmux = () => (
  <Button variant="default" isLarge style={{ flex: 1 }} onPress={() => void openWholeApp()}>
    Open Grabmux
  </Button>
)

const Row = ({ note, children }: { note: ReactNode; children: ReactNode }) => (
  <>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{children}</View>
    {typeof note === 'string' ? (
      <Status size="small" tone="muted">
        {note}
      </Status>
    ) : (
      note
    )}
  </>
)
