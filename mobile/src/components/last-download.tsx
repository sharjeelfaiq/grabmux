import type { Video } from '@shared/api'
import { formatBytes } from '@shared/format-bytes'
import { qualityName } from '@shared/quality'
import { countFiles } from '@shared/split'
import { missingSubtitlesMessage, type SubtitleResult } from '@shared/subtitles'
import {
  useDownloadStore,
  type FailedDownload,
  type FinishedDownload,
} from '@shared/ui/download-store'
import { SAVED_NOTES } from '@shared/ui/progress-text'
import { useVideoStore } from '@shared/ui/video-store'
import { useState, type ReactNode } from 'react'
import { savedFile } from '../platform/saving'
import { Button } from '../ui/button'
import { Notice, Stack, Wrap } from '../ui/layout'
import { Alert, Heading, Status, Text } from '../ui/text'
import { FailureMessage } from './failure-message'
import { Frame, LargeImage, useLargePicture } from './picture'
import { share } from './share'

/** How the download ended that the user started, until it is closed or the next one starts. */
export function LastDownload() {
  const { download, goBack, close } = useDownloadStore()
  if (download.status === 'finished') return <Finished download={download} />
  if (download.status === 'failed') return <Failed download={download} />
  if (download.status !== 'idle' || !download.note) return null
  return (
    <Notice
      action={
        <>
          {download.stopped && <Button onPress={goBack}>Show the video again</Button>}
          <Button onPress={close}>Close</Button>
        </>
      }
    >
      <Status>{download.note}</Status>
    </Notice>
  )
}

const CANNOT_OPEN = 'No app on this phone could open this file. Try Show in folder.'

function Finished({ download }: { download: FinishedDownload }) {
  const close = useDownloadStore((state) => state.close)
  const [problem, setProblem] = useState<string | null>(null)
  const { jobId, video, choice, file, bytes, files, subtitles, notes } = download
  const open = async (action: 'open' | 'show') =>
    setProblem(await grabmux.openDownload({ jobId, action }).catch(() => CANNOT_OPEN))
  return (
    <Ended video={video}>
      <Stack gap={4}>
        <Heading tone="success" accessibilityLiveRegion="polite">
          Saved and checked
        </Heading>
        <Text isBold numberOfLines={2}>
          {video.title}
        </Text>
        <Text size="small" tone="muted">
          {[qualityName(choice.quality), files && countFiles(files), formatBytes(bytes)]
            .filter(Boolean)
            .join(', ')}
        </Text>
        <Text size="small" tone="muted">
          {savedFile(file).name}
        </Text>
        {notes?.map((note) => (
          <Text key={note}>{SAVED_NOTES[note]}</Text>
        ))}
        {subtitles && <Subtitles result={subtitles} />}
      </Stack>
      <Wrap>
        <Button variant="default" onPress={() => void open('open')}>
          Open file
        </Button>
        {!files && <Button onPress={() => void share(file).then(setProblem)}>Share</Button>}
        <Button onPress={() => void open('show')}>Show in folder</Button>
        <Button onPress={close}>Close</Button>
      </Wrap>
      {problem && <Alert>{problem}</Alert>}
    </Ended>
  )
}

const Subtitles = ({ result: { saved, missing, place } }: { result: SubtitleResult }) => (
  <>
    {saved.length > 0 && (
      <Text>
        Subtitles {place === 'inside' ? 'inside' : 'beside'} the video: {saved.join(', ')}.
        {place === 'beside-instead' && ' They could not be put inside the file.'}
      </Text>
    )}
    {missing.length > 0 && (
      <Text tone="error">{missingSubtitlesMessage(missing)} The video is complete.</Text>
    )}
  </>
)

function Failed({ download }: { download: FailedDownload }) {
  const { start, goBack, close, mergeAgain, deleteFiles } = useDownloadStore()
  const { changeLink, readAgain, updateAndRead } = useVideoStore()
  const { video, choice, failure, canMergeAgain, canResume } = download
  return (
    <Ended video={video}>
      <Text isBold numberOfLines={2}>
        {video.title}
      </Text>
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
        }}
        onMergeAgain={canMergeAgain ? () => void mergeAgain() : undefined}
        onDeleteFiles={canMergeAgain ? () => void deleteFiles() : undefined}
      />
      {canResume && (
        <Text>The unfinished files are kept, so the download can go on from where it stopped.</Text>
      )}
      <Wrap>
        <Button onPress={goBack}>Choose another quality</Button>
        <Button onPress={close}>Close</Button>
      </Wrap>
    </Ended>
  )
}

function Ended({ video, children }: { video: Video; children: ReactNode }) {
  const picture = useLargePicture(video.id, video.thumbnailUrl)
  return (
    <Stack accessibilityLabel="Last download">
      <Frame hasPicture={picture.url !== null}>
        <LargeImage picture={picture} />
      </Frame>
      {children}
    </Stack>
  )
}
