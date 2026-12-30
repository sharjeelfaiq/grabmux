import { formatDuration } from '@shared/common/format-duration'
import { nameWithSubtitles, qualityName } from '@shared/facts/video/quality'
import { speedText } from '@shared/facts/downloads/speed-limit'
import {
  titleOf,
  useDownloadStore,
  type RunningDownload,
} from '@shared/ui/downloads/download-store'
import {
  amountText,
  percentOf,
  progressText,
  RESTARTED,
  timeText,
} from '@shared/ui/downloads/progress-text'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import {
  canFinish,
  liftSpeedLimit,
  useRunningNow,
  type RunningCard,
} from '@shared/ui/downloads/running-now'
import { use, useState } from 'react'
import { Animated, View } from 'react-native'
import { Button } from '../../ui/button'
import { RADIUS, TAG, useColours } from '../../ui/colours'
import { Wrap } from '../../ui/layout'
import { useIsBelowWindow } from '../../ui/above/dialog'
import { moveNext, useMotionStore } from '../../ui/motion'
import { IsCovered } from '../../ui/moving-page'
import { ProgressBar, useGlide } from '../../ui/progress/line'
import { Late, Sign } from '../../ui/progress/waiting'
import { Heading, Status, Text } from '../../ui/text'
import { FILL, Frame, LargeImage, Tag, useLargePicture, useSavedPicture } from '../../ui/picture'
import { DiscardDialog, StopDialog } from './stop-dialog'
import { useIsTight } from '../../ui/letters'
import { useTravelPlace } from './travelling-picture'
import { useRoom, useWindowShape } from '../../ui/room'

/** The video that is being saved now, whether from the queue or not. */
export function DownloadingNow() {
  const running = useRunningNow()
  if (!running) return null
  return running.from === 'download' ? (
    <OwnDownload download={running.download} />
  ) : (
    <QueuedDownload key={running.item.id} {...running} />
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
      title={titleOf(download)}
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

/** So much room has how much is done, with the usual letters. */
const AMOUNT = 75

function Running(props: RunningCard) {
  const { title, about, progress, step, warnings, isStopping, hasFiles, onStop, onFinish } = props
  const { jobId } = props
  const Asking = onFinish ? DiscardDialog : StopDialog
  const [isAsking, setIsAsking] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const isTight = useIsTight(56 + AMOUNT * useRoom().fontScale)
  const { isLow } = useWindowShape()
  return (
    <View style={isLow && { flexDirection: 'row' }}>
      <SavingPicture {...props} />
      <View
        style={{
          ...{ paddingHorizontal: 20, paddingTop: isLow ? 0 : 14, gap: 4 },
          // On a phone on its side everything is beside the picture.
          ...(isLow && { flex: 1 }),
        }}
      >
        <View style={{ flexDirection: isTight ? 'column-reverse' : 'row', columnGap: 16 }}>
          <View style={!isTight && { flex: 1 }}>
            <Text isBold size="large" numberOfLines={2}>
              {title}
            </Text>
            <Text tone="muted" style={{ fontVariant: ['tabular-nums'] }}>
              {isStopping ? 'Stopping' : (step ?? timeText(progress))}
            </Text>
          </View>
          <Amount progress={progress} isAlone={isTight} />
        </View>
        <Line {...props} />
        <Wrap>
          {canFinish(props) && (
            <Button variant="default" onPress={onFinish}>
              Stop and save
            </Button>
          )}
          <Button
            accessibilityLabel={isStopping ? undefined : `Cancel: ${title}`}
            disabled={isStopping}
            onPress={() => (hasFiles ? setIsAsking(true) : onStop(false))}
          >
            Cancel
          </Button>
          <Button
            accessibilityState={{ expanded: isOpen }}
            onPress={() => {
              moveNext()
              setIsOpen(!isOpen)
            }}
          >
            {isOpen ? 'Less' : 'Details'}
          </Button>
        </Wrap>
        {isOpen && (
          <View style={{ gap: 2, paddingBottom: 4 }}>
            <Text size="small" tone="muted" style={{ fontVariant: ['tabular-nums'] }}>
              {step ?? progressText(progress)}
            </Text>
            <Text size="small" tone="muted">
              {about}
            </Text>
            <Text size="small" tone="muted">
              {onFinish ? 'The recording' : 'The download'} goes on when you use other apps or turn
              the screen off.
            </Text>
          </View>
        )}
        {progress?.speedLimit && jobId && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Text size="small" style={{ flex: 1 }}>
              Limited to {speedText(progress.speedLimit)}.
            </Text>
            <Button variant="plain" onPress={() => liftSpeedLimit(jobId)}>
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
      </View>
      {isAsking && (
        <Asking
          onClose={() => setIsAsking(false)}
          onStop={(keepPartialFiles) => {
            setIsAsking(false)
            onStop(keepPartialFiles)
          }}
        />
      )}
    </View>
  )
}

/** Whether something lies above Downloading. Only one thing on the screen moves by itself. */
function useIsBehind(): boolean {
  const isCovered = use(IsCovered)
  return useIsBelowWindow() || isCovered
}

interface AmountProps extends Pick<RunningCard, 'progress'> {
  /** It has a line of its own. */
  isAlone: boolean
}

/** How much is done, in large letters. Until somebody knows it, the sign for waiting stands in its place. */
function Amount({ progress, isAlone }: AmountProps) {
  const isBehind = useIsBehind()
  if (!progress || (progress.percent === null && !progress.recorded)) {
    // No higher than the two lines beside it, so that nothing moves when the number comes.
    return (
      <View style={{ marginVertical: isAlone ? 6 : -4 }}>
        <Late>
          <Sign isStill={isBehind} />
        </Late>
      </View>
    )
  }
  if (progress.percent === null) return null
  return (
    <Heading accessibilityRole="none" size="start" style={{ fontVariant: ['tabular-nums'] }}>
      {amountText(progress)}
    </Heading>
  )
}

/** The same as a line. A soft wave says that it goes on, and it is flat while the download waits. */
function Line({ progress, isStopping }: RunningCard) {
  const isBehind = useIsBehind()
  const hasMotion = useMotionStore((state) => state.hasMotion === true)
  const isWaiting = !progress || progress.retry !== undefined || progress.recorded?.waits === true
  const isStill = isBehind || isStopping || isWaiting || !hasMotion
  // Of a stream nobody knows the end.
  const percent = progress?.recorded ? null : (percentOf(progress) ?? 0)
  return (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={{ marginTop: 6, marginBottom: 10 }}
    >
      <ProgressBar isLarge percent={percent} isAlive={!isStill} />
    </View>
  )
}

/** The picture gets its colours back from left to right while the video is saved. */
function SavingPicture({ videoId, small, seconds, progress }: RunningCard) {
  const colours = useColours()
  const picture = useLargePicture(videoId, small)
  const [width, setWidth] = useState(0)
  /** Large words would cover the whole picture. */
  const isTight = useIsTight(48, 210)
  const { width: page, height } = useRoom()
  const { isLow, hasRail } = useWindowShape()
  // A low window would show nothing but the picture.
  const maxWidth = Math.max(260, height * 0.8)
  // From one edge of a usual phone to the other.
  const isWide = isLow || hasRail || page > maxWidth
  const percent = percentOf(progress)
  const { view, opacity } = useTravelPlace(videoId, 'now', picture.url)
  // Of a stream, everything so far is there.
  const { cover, content } = useGlide(progress?.recorded ? 100 : (percent ?? 0), width)
  return (
    <View
      style={{
        maxWidth,
        ...(isWide && { marginLeft: 20, marginRight: isLow ? 0 : 20 }),
        ...(isLow && { width: Math.min(maxWidth, page * 0.4) }),
      }}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
    >
      <Frame
        ref={view}
        hasPicture={picture.url !== null}
        style={{ borderRadius: isWide ? RADIUS.large : 0, opacity }}
      >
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
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                right: -2,
                width: 6,
                borderLeftWidth: 2,
                borderColor: TAG,
                backgroundColor: colours.primary,
              }}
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
          {percent === null && (
            <Tag isLarge={!isTight} style={{ top: 12, left: 12 }}>
              {amountText(progress)}
            </Tag>
          )}
        </View>
        {seconds !== null && <Tag style={{ right: 12, bottom: 12 }}>{formatDuration(seconds)}</Tag>}
      </Frame>
    </View>
  )
}
