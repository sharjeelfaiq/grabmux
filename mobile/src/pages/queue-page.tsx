import type { QueueState } from '@shared/api'
import { canTryAgain, explain } from '@shared/failures'
import { qualityName } from '@shared/quality'
import { siteOf } from '@shared/sites'
import { missingSubtitlesMessage } from '@shared/subtitles'
import { blockedTexts, stopNote } from '@shared/ui/blocked'
import { canChange, useChangeStore } from '@shared/ui/change-store'
import { ALLOW_DATA, holdTexts } from '@shared/ui/hold'
import { SAVED_LOW } from '@shared/ui/held-back'
import { useAppStore } from '@shared/ui/app-store'
import { progressText, RESTARTED, SAVED_NOTES } from '@shared/ui/progress-text'
import { useQueueStore } from '@shared/ui/queue-store'
import { waitingVideos } from '@shared/ui/queue-view'
import { useState } from 'react'
import { View } from 'react-native'
import { ChangeDialog } from '../components/change-dialog'
import { FailureReport, LogButtons } from '../components/failure-message'
import { Notice } from '../components/notice'
import { PageLayout } from '../components/page-layout'
import { ProgressLine } from '../components/progress-line'
import { SavedPicture } from '../components/saved-picture'
import { StopDialog } from '../components/stop-dialog'
import { askForNotifications } from '../store/notification-permission'
import { Button } from '../ui/button'
import { useColours } from '../ui/colours'
import { Card, Lines, Stack, Wrap } from '../ui/layout'
import { Alert, Text } from '../ui/text'

type Item = QueueState['items'][number]

export function QueuePage() {
  const { queue, problem, start } = useQueueStore()
  const openPage = useAppStore((state) => state.openPage)
  const changeAll = useChangeStore((store) => store.open)
  if (!queue) return <PageLayout title="Queue">{null}</PageLayout>

  const { items, isRunning, stop, hold } = queue
  const { waiting, next, needsStart } = waitingVideos(queue)
  const isIdle = waiting.length > 0 && !isRunning
  const begin = () => void askForNotifications().then(start)
  return (
    <PageLayout
      title="Queue"
      footer={
        // After a stop, the button is beside the explanation.
        needsStart &&
        !(stop && isIdle) && (
          <Stack gap={10}>
            <Text>
              {isRunning
                ? 'The videos you did not start wait until you start the queue.'
                : 'The queue is not running. Videos are saved one at a time, from top to bottom.'}
            </Text>
            <Button variant="default" onPress={begin}>
              Start queue
            </Button>
          </Stack>
        )
      }
    >
      <Stack gap={20}>
        {stop && isIdle && (
          <FailureReport
            failure={stop.failure}
            message={stop.message}
            note={stopNote(stop.failure)}
            step={{ label: 'Start queue again', run: begin }}
            onSignedIn={begin}
          />
        )}
        <HoldNotice queue={queue} />
        {blockedTexts(queue).map(({ site, title, message }) => (
          <Notice key={site}>
            <Text isBold>{title}</Text>
            <Text>{message}</Text>
          </Notice>
        ))}
        {problem && <Alert>{problem}</Alert>}
        {items.length > 0 ? (
          <Card accessibilityLabel="Videos in the queue">
            <Lines>
              {items.map((item) => (
                <QueueRow
                  key={item.id}
                  item={item}
                  isFirst={item === waiting[0]}
                  isNext={item === next}
                  isLast={item === waiting.at(-1)}
                />
              ))}
            </Lines>
          </Card>
        ) : (
          <Stack>
            <Text isBold size="large" accessibilityRole="header">
              The queue is empty
            </Text>
            <Text>
              Paste a link on the Download page, then choose Add to queue. You can also paste
              several links, one on each line.
            </Text>
            <Button style={{ alignSelf: 'flex-start' }} onPress={() => openPage('download')}>
              Go to Download
            </Button>
          </Stack>
        )}
        {waiting.length > 1 && (
          <Button style={{ alignSelf: 'flex-start' }} onPress={() => void changeAll()}>
            Change all waiting videos
          </Button>
        )}
        <ChangeDialog />
        {isRunning && !hold && (
          <Text tone="muted">
            Videos are saved one at a time, from top to bottom, also when you use other apps.
          </Text>
        )}
      </Stack>
    </PageLayout>
  )
}

function HoldNotice({ queue }: { queue: QueueState }) {
  const allowData = useQueueStore((state) => state.allowData)
  const hold = holdTexts(queue)
  if (!hold) return null
  const button = hold.canAllow && (
    <Button onPress={() => void allowData(hold.id)}>{ALLOW_DATA}</Button>
  )
  return (
    <Notice action={button}>
      <Text>{hold.message}</Text>
      <Text tone="muted" numberOfLines={2}>
        {hold.video}, {hold.size}
      </Text>
    </Notice>
  )
}

interface QueueRowProps {
  item: Item
  /** Among those that wait. */
  isFirst: boolean
  isLast: boolean
  isNext: boolean
}

function QueueRow({ item, isFirst, isLast, isNext }: QueueRowProps) {
  const colours = useColours()
  const { remove, cancel, move, retry } = useQueueStore()
  const change = useChangeStore((store) => store.open)
  const [isAsking, setIsAsking] = useState(false)
  const { id, videoId, title, quality, subtitles, state, jobId, missingSubtitles, failure, log } =
    item

  return (
    <View
      style={{
        padding: 14,
        paddingBottom: 6,
        gap: 6,
        backgroundColor: state === 'running' ? colours['signal-pale'] : undefined,
      }}
    >
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {/* A video from a list has its title and its picture only after it was read. */}
        <SavedPicture key={title} videoId={videoId} />
        <View style={{ flex: 1 }}>
          <Text isBold numberOfLines={2}>
            {title}
          </Text>
          <Text tone={state === 'running' ? 'normal' : 'muted'}>
            {qualityName(quality)}
            {subtitles && ' with subtitles'}, <ItemState item={item} isNext={isNext} />
          </Text>
        </View>
      </View>
      {missingSubtitles.length > 0 && <Text>{missingSubtitlesMessage(missingSubtitles)}</Text>}
      {item.isHeldBack && <Text>{SAVED_LOW}</Text>}
      {item.notes.map((note) => (
        <Text key={note}>{SAVED_NOTES[note]}</Text>
      ))}
      {jobId && state === 'running' && <ItemProgress jobId={jobId} />}
      <Wrap
        gap={4}
        style={state === 'waiting' || state === 'done' ? { marginLeft: -8 } : undefined}
      >
        {state === 'waiting' && (
          <>
            <Button
              variant="link"
              accessibilityLabel={`Move up: ${title}`}
              disabled={isFirst}
              onPress={() => void move({ id, to: 'up' })}
            >
              Move up
            </Button>
            <Button
              variant="link"
              accessibilityLabel={`Move down: ${title}`}
              disabled={isLast}
              onPress={() => void move({ id, to: 'down' })}
            >
              Move down
            </Button>
          </>
        )}
        {state === 'failed' && canTryAgain(failure ?? 'unknown') && (
          <Button accessibilityLabel={`Try again: ${title}`} onPress={() => void retry(id)}>
            Try again
          </Button>
        )}
        {canChange(item) && (
          <Button
            variant="link"
            accessibilityLabel={`Change: ${title}`}
            onPress={() => void change(item)}
          >
            Change
          </Button>
        )}
        {state === 'failed' && log && <LogButtons key={log} log={log} title={title} />}
        {state === 'running' ? (
          <Button
            accessibilityLabel={`Cancel: ${title}`}
            style={{ marginBottom: 6 }}
            // Before the download starts there are no files to ask about.
            onPress={() =>
              jobId ? setIsAsking(true) : void cancel({ id, keepPartialFiles: false })
            }
          >
            Cancel
          </Button>
        ) : (
          <Button
            variant="link"
            accessibilityLabel={`Remove: ${title}`}
            onPress={() => void remove(id)}
          >
            Remove
          </Button>
        )}
      </Wrap>
      {isAsking && state === 'running' && (
        <StopDialog
          onClose={() => setIsAsking(false)}
          onStop={(keepPartialFiles) => {
            setIsAsking(false)
            void cancel({ id, keepPartialFiles })
          }}
        />
      )}
    </View>
  )
}

function ItemState({
  item: { state, failure, jobId, videoId },
  isNext,
}: {
  item: Item
  isNext: boolean
}) {
  if (state === 'waiting') return isNext ? 'next' : 'waiting'
  if (state === 'done') return <Text tone="success">saved and checked</Text>
  if (state === 'running') return jobId ? 'downloading' : 'getting ready'
  return <Text tone="error">not saved: {explain(failure ?? 'unknown', siteOf(videoId)).title}</Text>
}

function ItemProgress({ jobId }: { jobId: string }) {
  const report = useQueueStore(({ progress }) =>
    progress?.jobId === jobId ? progress.report : null,
  )
  const percent = report ? report.percent : 0
  return (
    <View style={{ gap: 4 }}>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Download"
        accessibilityValue={
          percent === null ? undefined : { min: 0, max: 100, now: Math.floor(percent) }
        }
      >
        <ProgressLine percent={percent} height={12} />
      </View>
      <Text>{report ? progressText(report) : 'Starting'}</Text>
      {report?.restarted && <Text>{RESTARTED[report.restarted]}</Text>}
    </View>
  )
}
