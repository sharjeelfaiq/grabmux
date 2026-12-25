import type { Progress, RestartReason } from '@shared/api'
import { formatBytes } from '@shared/format-bytes'
import { formatTimeLeft } from '@shared/format-time-left'
import { useDownloadStore, type RunningDownload } from '@shared/ui/download-store'
import { useState } from 'react'
import { View } from 'react-native'
import { Button } from '../ui/button'
import { Stack, Wrap } from '../ui/layout'
import { Heading, Status, Text } from '../ui/text'
import { JoiningLines } from './joining-lines'
import { StopDialog } from './stop-dialog'

export const RESTARTED: Record<RestartReason, string> = {
  changed:
    'YouTube has changed the streams of this video since the last attempt, so the download started again.',
  damaged: 'The unfinished files were damaged, so the download started again.',
}

export function DownloadProgress({ download }: { download: RunningDownload }) {
  const { progress, warnings, isStopping, choice } = download
  const { cancel, addAnother } = useDownloadStore()
  const [isAsking, setIsAsking] = useState(false)
  const stop = (keepPartialFiles: boolean) => {
    setIsAsking(false)
    void cancel(keepPartialFiles)
  }

  return (
    <Stack gap={16}>
      <Percent progress={progress} />
      {progress?.retry ? (
        <Status>
          The connection was lost. Trying again ({progress.retry.attempt} of {progress.retry.of}).
        </Status>
      ) : (
        <Wrap style={{ minHeight: 23, columnGap: 16 }}>
          {progress?.secondsLeft != null && (
            <Text isBold>{formatTimeLeft(progress.secondsLeft)}</Text>
          )}
          {progress?.bytesPerSecond ? (
            <Text tone="muted">{formatBytes(progress.bytesPerSecond)} per second</Text>
          ) : null}
        </Wrap>
      )}
      <JoiningLines
        progress={progress}
        isSoundOnly={choice.quality.kind === 'audio'}
        hasSubtitles={choice.subtitles !== undefined}
      />
      {progress?.restarted && <Status>{RESTARTED[progress.restarted]}</Status>}
      {warnings.map((warning) => (
        <Text key={warning}>{warning}</Text>
      ))}
      <Text tone="muted">The download goes on when you use other apps or turn the screen off.</Text>
      <Wrap>
        <Button disabled={isStopping} onPress={addAnother}>
          Add another video
        </Button>
        <Button disabled={isStopping} onPress={() => setIsAsking(true)}>
          {isStopping ? 'Stopping' : 'Cancel download'}
        </Button>
      </Wrap>
      {isAsking && <StopDialog onClose={() => setIsAsking(false)} onStop={stop} />}
    </Stack>
  )
}

function Percent({ progress }: { progress: Progress | null }) {
  // Before the first report nothing is known. Later, null means an unknown size.
  const percent = progress ? progress.percent : 0
  const shown = percent === null ? null : Math.floor(percent)
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Download"
      accessibilityValue={shown === null ? undefined : { min: 0, max: 100, now: shown }}
    >
      <Heading
        maxFontSizeMultiplier={1.3}
        style={shown !== null && { fontSize: 76, lineHeight: 80, fontVariant: ['tabular-nums'] }}
      >
        {shown === null ? 'Downloading, size unknown' : `${shown}%`}
      </Heading>
    </View>
  )
}
