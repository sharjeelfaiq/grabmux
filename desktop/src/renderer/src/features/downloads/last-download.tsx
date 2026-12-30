import { useState, type ReactNode } from 'react'
import type { Video } from '@shared/api'
import { formatBytes } from '@shared/common/format-bytes'
import { qualityName } from '@shared/facts/video/quality'
import { countFiles } from '@shared/facts/parts/split'
import { subtitleTexts, type SubtitleResult } from '@shared/facts/text/subtitles'
import { FailureMessage } from '@/features/problems/failure-message'
import { Frame, LargeImage, useLargePicture } from '@/ui/picture'
import { Button } from '@/ui/button'
import { MenuButton, MenuGroup, MoreMenu } from '@/ui/menus/more-menu'
import { hasMenu } from '@/ui/menus/right-click'
import { Alert, Notice } from '@/ui/notice'
import {
  titleOf,
  useDownloadStore,
  type FailedDownload,
  type FinishedDownload,
} from '@shared/ui/downloads/download-store'
import { wayToOpen } from '@shared/ui/listen/listen-view'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import type { SavedVideo } from '@shared/ui/saved/history-view'
import { keepVideo } from '@shared/ui/sign-in/bot-check'
import { SAVED_NOTES } from '@shared/ui/downloads/progress-text'
import { useVideoStore } from '@shared/ui/video/video-store'
import { Title } from '@/ui/title'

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
    <Notice
      label="Last download"
      buttons={
        <>
          {isStopped && <Button onClick={goBack}>Show the video again</Button>}
          <Button onClick={closeIt}>Close</Button>
        </>
      }
    >
      <p role="status">{note}</p>
    </Notice>
  )
}

/** It is among the saved videos by now, unless the list could not take it. Then the file itself can be opened. */
function OpenIt({ file, openFile }: { file: string; openFile: () => void }) {
  const item = useHistoryStore(({ items }) => items?.find((item) => item.file === file))
  return item?.bytes ? <OpenSaved item={item} /> : <Button onClick={openFile}>Open file</Button>
}
function OpenSaved({ item }: { item: SavedVideo }) {
  const { name, run } = wayToOpen(item)
  return <Button onClick={run}>{name}</Button>
}

function Finished({ download }: { download: FinishedDownload }) {
  const [problem, setProblem] = useState<string | null>(null)
  const { jobId, video, choice, file, bytes, files, subtitles, notes } = download
  const open = async (action: 'open' | 'show') =>
    setProblem(await grabmux.openDownload({ jobId, action }))
  return (
    <Ended video={video} isSaved>
      <div className="flex items-start gap-2">
        <div role="status" className="min-w-0 flex-1">
          <Title as="h2" className="line-clamp-2 text-lg leading-snug font-bold wrap-anywhere">
            {titleOf(download)}
          </Title>
          <p className="text-success">Saved and checked</p>
          {notes?.map((note) => (
            <p key={note} className="mt-1 text-sm">
              {SAVED_NOTES[note]}
            </p>
          ))}
          {subtitles && <Subtitles result={subtitles} />}
        </div>
        <MoreMenu
          title={titleOf(download)}
          note={
            <>
              <p>
                {[qualityName(choice.quality), files && countFiles(files), formatBytes(bytes)]
                  .filter(Boolean)
                  .join(', ')}
              </p>
              <p>{file}</p>
            </>
          }
        >
          <MenuGroup name="Open and share">
            <MenuButton onClick={() => void open('open')}>Open in another app</MenuButton>
          </MenuGroup>
        </MoreMenu>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <OpenIt file={file} openFile={() => void open('open')} />
        <Button onClick={() => void open('show')}>Show in folder</Button>
        <Button variant="plain" onClick={closeIt}>
          Close
        </Button>
      </div>
      {problem && <Alert className="mt-3">{problem}</Alert>}
    </Ended>
  )
}

function Subtitles({ result }: { result: SubtitleResult }) {
  const { saved, missing } = subtitleTexts(result)
  return (
    <div className="mt-1 max-w-[62ch] text-sm">
      {saved && <p>{saved}</p>}
      {missing && <p className="text-destructive">{missing}</p>}
    </div>
  )
}

function Failed({ download }: { download: FailedDownload }) {
  const { tryAgain, goBack, close, mergeAgain, deleteFiles } = useDownloadStore()
  const { changeLink, readAgain, updateAndRead } = useVideoStore()
  const { video, failure, canMergeAgain, canResume } = download
  return (
    <Ended video={video}>
      <Title className="mb-1.5 line-clamp-2 font-semibold wrap-anywhere">{titleOf(download)}</Title>
      <FailureMessage
        failure={failure}
        onUpdate={() => {
          goBack()
          void updateAndRead(failure)
        }}
        onTryAgain={() => void tryAgain()}
        onReadAgain={() => {
          goBack()
          readAgain()
        }}
        onAnotherLink={() => {
          close()
          changeLink('', true)
          document.getElementById('link')?.focus()
        }}
        keep={() => keepVideo(video.id, download.choice)}
        onMergeAgain={canMergeAgain ? () => void mergeAgain() : undefined}
        onDeleteFiles={canMergeAgain ? () => void deleteFiles() : undefined}
      />
      {canResume && (
        <p className="mt-3 max-w-[62ch]">
          The unfinished files are kept, so the download can go on from where it stopped.
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={goBack}>Choose another quality</Button>
        <Button variant="plain" onClick={closeIt}>
          Close
        </Button>
      </div>
    </Ended>
  )
}

interface EndedProps {
  video: Video
  isSaved?: boolean
  children: ReactNode
}

function Ended({ video, isSaved, children }: EndedProps) {
  const picture = useLargePicture(video.id, video.thumbnailUrl)
  return (
    <section aria-label="Last download" {...(isSaved && hasMenu())} className="flex gap-4 md:gap-5">
      <Frame
        hasPicture={picture.url !== null}
        // A message about a problem stands still.
        travels={isSaved ? { videoId: video.id, kind: 'last' } : undefined}
        className="w-36 shrink-0 self-start md:w-56"
      >
        <LargeImage picture={picture} />
      </Frame>
      <div className="min-w-0 flex-1">{children}</div>
    </section>
  )
}
