import { formatBytes } from '@shared/format-bytes'
import { missingSubtitlesMessage, type SubtitleResult } from '@shared/subtitles'
import { useDownloadStore, type FinishedDownload as Finished } from '@shared/ui/download-store'
import { useVideoStore } from '@shared/ui/video-store'
import { useState } from 'react'
import engine from '../../modules/grabmux-engine'
import { savedFile } from '../platform/saving'
import { Button } from '../ui/button'
import { Stack, Wrap } from '../ui/layout'
import { Alert, Heading, Text } from '../ui/text'
import { VideoSummary } from './video-summary'

/** Gives the file to another app that the user picks from Android's own list. */
export async function share(file: string): Promise<string | null> {
  const { address, type } = savedFile(file)
  return engine.shareVideo(address, type).then(
    () => null,
    () => 'Android could not share this file.',
  )
}

export function FinishedDownload({ download }: { download: Finished }) {
  const clear = useDownloadStore((state) => state.clear)
  const changeLink = useVideoStore((state) => state.changeLink)
  const [problem, setProblem] = useState<string | null>(null)

  const { jobId, video, file, bytes, subtitles } = download
  const open = async (action: 'open' | 'show') =>
    setProblem(await grabmux.openDownload({ jobId, action }).catch(() => CANNOT_OPEN))

  return (
    <Stack gap={14}>
      <Heading tone="success" accessibilityLiveRegion="polite">
        Saved and checked
      </Heading>
      <VideoSummary video={video} size="large" extra={formatBytes(bytes)} />
      <Text>{savedFile(file).name}</Text>
      {subtitles && <Subtitles result={subtitles} />}
      <Wrap>
        <Button variant="default" onPress={() => void open('open')}>
          Open file
        </Button>
        <Button onPress={() => void share(file).then(setProblem)}>Share</Button>
        <Button onPress={() => void open('show')}>Show in folder</Button>
        <Button
          onPress={() => {
            clear()
            changeLink('', true)
          }}
        >
          Save another video
        </Button>
      </Wrap>
      {problem && <Alert>{problem}</Alert>}
    </Stack>
  )
}

export const CANNOT_OPEN = 'No app on this phone could open this file. Try Show in folder.'

function Subtitles({ result: { saved, missing, place } }: { result: SubtitleResult }) {
  return (
    <Stack gap={4}>
      {saved.length > 0 && (
        <Text>
          Subtitles {place === 'inside' ? 'inside' : 'beside'} the video: {saved.join(', ')}.
          {place === 'beside-instead' && ' They could not be put inside the file.'}
        </Text>
      )}
      {missing.length > 0 && (
        <Text tone="error">{missingSubtitlesMessage(missing)} The video is complete.</Text>
      )}
    </Stack>
  )
}
