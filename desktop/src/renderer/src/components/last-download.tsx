import { useState, type ReactNode } from 'react'
import type { Video } from '@shared/api'
import { formatBytes } from '@shared/format-bytes'
import { qualityName } from '@shared/quality'
import { countFiles } from '@shared/split'
import { missingSubtitlesMessage, type SubtitleResult } from '@shared/subtitles'
import { FailureMessage } from '@/components/failure-message'
import { Frame, LargeImage, useLargePicture } from '@/components/picture'
import { Button } from '@/components/ui/button'
import { NOTICE } from '@/components/ui/notice'
import {
  useDownloadStore,
  type FailedDownload,
  type FinishedDownload,
} from '@shared/ui/download-store'
import { SAVED_NOTES } from '@shared/ui/progress-text'
import { useVideoStore } from '@shared/ui/video-store'

/** How the download ended that the user started, until it is closed or the next one starts. */
export function LastDownload() {
  const download = useDownloadStore((state) => state.download)
  switch (download.status) {
    case 'finished':
      return <Finished download={download} />
    case 'failed':
      return <Failed download={download} />
    case 'idle':
      return download.note ? <Note note={download.note} isStopped={!!download.stopped} /> : null
    default:
      return null
  }
}

/** Closing takes the buttons away, so the keyboard goes on at the link. */
function closeIt() {
  useDownloadStore.getState().close()
  document.getElementById('link')?.focus()
}

function Note({ note, isStopped }: { note: string; isStopped: boolean }) {
  const goBack = useDownloadStore((state) => state.goBack)
  return (
    <section aria-label="Last download" className={NOTICE}>
      <p role="status" className="min-w-0 flex-1 basis-60">
        {note}
      </p>
      <div className="flex flex-wrap gap-2">
        {isStopped && <Button onClick={goBack}>Show the video again</Button>}
        <Button onClick={closeIt}>Close</Button>
      </div>
    </section>
  )
}

function Finished({ download }: { download: FinishedDownload }) {
  const [problem, setProblem] = useState<string | null>(null)
  const { jobId, video, choice, file, bytes, files, subtitles, notes } = download
  const open = async (action: 'open' | 'show') =>
    setProblem(await grabmux.openDownload({ jobId, action }))
  return (
    <Ended video={video}>
      <div role="status">
        <h2 className="text-[22px] leading-tight font-bold text-success">Saved and checked</h2>
        <p className="mt-1.5 line-clamp-2 font-semibold wrap-anywhere">{video.title}</p>
        <p className="text-sm text-muted-foreground">
          {[qualityName(choice.quality), files && countFiles(files), formatBytes(bytes)]
            .filter(Boolean)
            .join(', ')}
        </p>
        <p className="text-sm wrap-anywhere text-muted-foreground">{file}</p>
        {notes?.map((note) => (
          <p key={note} className="mt-1">
            {SAVED_NOTES[note]}
          </p>
        ))}
        {subtitles && <Subtitles result={subtitles} />}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="default" onClick={() => void open('open')}>
          Open file
        </Button>
        <Button onClick={() => void open('show')}>Show in folder</Button>
        <Button onClick={closeIt}>Close</Button>
      </div>
      {problem && (
        <p role="alert" className="mt-3 text-destructive">
          {problem}
        </p>
      )}
    </Ended>
  )
}

function Subtitles({ result: { saved, missing, place } }: { result: SubtitleResult }) {
  return (
    <div className="mt-1 max-w-[62ch]">
      {saved.length > 0 && (
        <p>
          Subtitles {place === 'inside' ? 'inside' : 'beside'} the video: {saved.join(', ')}.
          {place === 'beside-instead' && ' They could not be put inside the file.'}
        </p>
      )}
      {missing.length > 0 && (
        <p className="text-destructive">
          {missingSubtitlesMessage(missing)} The video is complete.
        </p>
      )}
    </div>
  )
}

function Failed({ download }: { download: FailedDownload }) {
  const { start, goBack, close, mergeAgain, deleteFiles } = useDownloadStore()
  const { changeLink, readAgain, updateAndRead } = useVideoStore()
  const { video, choice, failure, canMergeAgain, canResume } = download
  return (
    <Ended video={video}>
      <p className="mb-1.5 line-clamp-2 font-semibold wrap-anywhere">{video.title}</p>
      <FailureMessage
        failure={failure}
        onUpdate={() => {
          goBack()
          void updateAndRead(failure)
        }}
        onTryAgain={() => void start(video, choice)}
        onReadAgain={() => {
          goBack()
          readAgain()
        }}
        onAnotherLink={() => {
          close()
          changeLink('', true)
          document.getElementById('link')?.focus()
        }}
        onMergeAgain={canMergeAgain ? () => void mergeAgain() : undefined}
        onDeleteFiles={canMergeAgain ? () => void deleteFiles() : undefined}
      />
      {canResume && (
        <p className="mt-3 max-w-[62ch]">
          The unfinished files are kept, so the download can go on from where it stopped.
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={goBack}>Choose another quality</Button>
        <Button onClick={closeIt}>Close</Button>
      </div>
    </Ended>
  )
}

interface EndedProps {
  video: Video
  children: ReactNode
}

function Ended({ video, children }: EndedProps) {
  const picture = useLargePicture(video.id, video.thumbnailUrl)
  return (
    <section aria-label="Last download" className="flex gap-4 md:gap-6">
      <Frame hasPicture={picture.url !== null} className="w-36 shrink-0 self-start md:w-72">
        <LargeImage picture={picture} />
      </Frame>
      <div className="min-w-0 flex-1">{children}</div>
    </section>
  )
}
