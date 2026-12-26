import { formatDuration } from '@shared/format-duration'
import { nameWithSubtitles, qualityName } from '@shared/quality'
import { speedText } from '@shared/speed-limit'
import { useDownloadStore, type RunningDownload } from '@shared/ui/download-store'
import { amountText, percentOf, progressText, RESTARTED } from '@shared/ui/progress-text'
import { useQueueStore } from '@shared/ui/queue-store'
import { canFinish, liftSpeedLimit, useRunningNow, type RunningCard } from '@shared/ui/running-now'
import { useState } from 'react'
import { Animated, useWindowDimensions, View } from 'react-native'
import { Button } from '../ui/button'
import { useColours } from '../ui/colours'
import { Stack } from '../ui/layout'
import { useGlide } from '../ui/progress'
import { Heading, Status, Text } from '../ui/text'
import { FILL, Frame, LargeImage, Tag, useLargePicture, useSavedPicture } from './picture'
import { DiscardDialog, StopDialog } from './stop-dialog'

/** The video that is being saved now, whether from the queue or not. */
export function DownloadingNow() {
  const running = useRunningNow()
  if (!running) return null
  return (
    <Stack>
      <Heading>{running.isLive ? 'Recording now' : 'Downloading now'}</Heading>
      {running.from === 'download' ? (
        <OwnDownload download={running.download} />
      ) : (
        <QueuedDownload key={running.item.id} {...running} />
      )}
    </Stack>
  )
}

function OwnDownload({ download }: { download: RunningDownload }) {
  const { cancel, finishRecording } = useDownloadStore()
  const { video, choice, progress, warnings, isStopping } = download
  // The download can be quicker than the picture, which most sites give only to Grabmux itself.
  const saved = useSavedPicture(video.thumbnailUrl ? null : video.id)
  return (
    <Running
      jobId={download.jobId}
      videoId={video.id}
      small={video.thumbnailUrl ?? saved}
      title={video.title}
      about={qualityName(choice.quality)}
      seconds={video.durationSeconds}
      progress={progress}
      warnings={warnings}
      isStopping={isStopping}
      hasFiles
      onStop={(keep) => void cancel(keep)}
      onFinish={video.isLive && (() => void finishRecording())}
    />
  )
}

type Queued = Extract<ReturnType<typeof useRunningNow>, { from: 'queue' }>

function QueuedDownload({ item, progress }: Queued) {
  const cancel = useQueueStore((state) => state.cancel)
  const { id, videoId, title, quality, subtitles, jobId } = item
  const small = useSavedPicture(videoId)
  const about = nameWithSubtitles(quality, subtitles !== undefined)
  return (
    <Running
      {...{ jobId, videoId, small, title, about, progress }}
      seconds={null}
      step={jobId ? undefined : 'Getting ready'}
      hasFiles={jobId !== null}
      onStop={(keepPartialFiles) => void cancel({ id, keepPartialFiles })}
    />
  )
}

function Running(props: RunningCard) {
  const { title, about, progress, step, warnings, isStopping, hasFiles, onStop, onFinish } = props
  const { jobId } = props
  const Asking = onFinish ? DiscardDialog : StopDialog
  const [isAsking, setIsAsking] = useState(false)
  return (
    <Stack>
      <SavingPicture {...props} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text isBold style={{ fontSize: 17 }} numberOfLines={2}>
            {title}
          </Text>
          <Text size="small" tone="muted" style={{ fontVariant: ['tabular-nums'] }}>
            {step ?? progressText(progress)}
          </Text>
          <Text size="small" tone="muted">
            {about}
          </Text>
        </View>
        <Button
          isSmall
          accessibilityLabel={isStopping ? undefined : `Cancel: ${title}`}
          disabled={isStopping}
          onPress={() => (hasFiles ? setIsAsking(true) : onStop(false))}
        >
          {isStopping ? 'Stopping' : 'Cancel'}
        </Button>
      </View>
      {canFinish(props) && (
        <Button variant="default" onPress={onFinish}>
          Stop and save
        </Button>
      )}
      {progress?.speedLimit && jobId && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text size="small" style={{ flex: 1 }}>
            Limited to {speedText(progress.speedLimit)}.
          </Text>
          <Button isSmall onPress={() => liftSpeedLimit(jobId)}>
            No limit for this one
          </Button>
        </View>
      )}
      {progress?.restarted && <Status size="small">{RESTARTED[progress.restarted]}</Status>}
      {warnings?.map((warning) => (
        <Text key={warning} size="small">
          {warning}
        </Text>
      ))}
      <Text size="small" tone="muted">
        {onFinish ? 'The recording' : 'The download'} goes on when you use other apps or turn the
        screen off.
      </Text>
      {isAsking && (
        <Asking
          onClose={() => setIsAsking(false)}
          onStop={(keepPartialFiles) => {
            setIsAsking(false)
            onStop(keepPartialFiles)
          }}
        />
      )}
    </Stack>
  )
}

/** The picture gets its colours back from left to right while the video is saved. */
function SavingPicture({ videoId, small, seconds, progress }: RunningCard) {
  const colours = useColours()
  const picture = useLargePicture(videoId, small)
  const [width, setWidth] = useState(0)
  // A phone on its side would show nothing but the picture.
  const maxWidth = Math.max(260, useWindowDimensions().height * 0.8)
  const percent = percentOf(progress)
  // Of a stream, everything so far is there.
  const { cover, content } = useGlide(progress?.recorded ? 100 : (percent ?? 0), width)
  return (
    <View style={{ maxWidth }} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
      <Frame hasPicture={picture.url !== null}>
        {/* Android before version 12 has no grey pictures, so the shade alone has to do there. */}
        <View style={[FILL, { filter: [{ grayscale: 1 }] }]}>
          <LargeImage picture={picture} />
        </View>
        <View style={[FILL, { backgroundColor: 'rgba(8, 10, 9, 0.6)' }]} />
        <Animated.View style={[FILL, { overflow: 'hidden' }, cover]}>
          <Animated.View style={[FILL, { backgroundColor: colours.muted }, content]}>
            <LargeImage picture={picture} />
          </Animated.View>
        </Animated.View>
        {percent !== null && (
          <Animated.View style={[FILL, cover]}>
            <View
              style={[
                FILL,
                { left: undefined, right: -2, width: 4, backgroundColor: colours.primary },
              ]}
            />
          </Animated.View>
        )}
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Download"
          accessibilityValue={
            percent === null
              ? { text: amountText(progress) }
              : { min: 0, max: 100, now: Math.floor(percent) }
          }
          style={FILL}
        >
          <Tag isLarge style={{ top: 10, left: 10 }}>
            {amountText(progress)}
          </Tag>
        </View>
        {seconds !== null && <Tag style={{ right: 10, bottom: 10 }}>{formatDuration(seconds)}</Tag>}
      </Frame>
    </View>
  )
}
