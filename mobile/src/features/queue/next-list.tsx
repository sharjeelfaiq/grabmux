import type { QueueState } from '@shared/api'
import { blockedTexts, stopOffer } from '@shared/ui/sign-in/blocked'
import { useChangeStore } from '@shared/ui/queue/change-store'
import { useAdded } from '@shared/ui/video/download-page'
import { ALLOW_DATA, holdTexts } from '@shared/ui/queue/hold'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { SHOWN_ROWS, useNextList } from '@shared/ui/queue/queue-view'
import { useScheduleStore } from '@shared/ui/queue/schedule-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { useState } from 'react'
import { View } from 'react-native'
import { askForNotifications } from '../app/notification-permission'
import { Button } from '../../ui/button'
import { Notice, Stack, Wrap } from '../../ui/layout'
import { MenuButton, MoreMenu } from '../../ui/more-menu'
import { Alert, Heading, Status, Text } from '../../ui/text'
import { ReminderNotices } from '../sign-in/bot-check'
import { CutOffNotice } from '../problems/cut-off'
import { FailureReport } from '../problems/failure-message'
import { NextGroup } from './next-group'
import { NextRow } from './next-row'
import { ScheduleDialog, ScheduleNotice } from './schedule'

const useStart = () => {
  const start = useQueueStore((state) => state.start)
  return () => void askForNotifications().then(start)
}

/** The videos that wait for their turn, and what became of some that did. */
export function NextList({ queue }: { queue: QueueState }) {
  const start = useStart()
  const changeAll = useChangeStore((store) => store.open)
  const plan = useScheduleStore((store) => store.open)
  const [count, setCount] = useState(SHOWN_ROWS)
  const { rows, isMore, canChangeAll, hasStart, hasPlan } = useNextList(queue, count)
  if (rows.length === 0) return null
  return (
    <Stack>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: -12 }}>
        <Heading style={{ flex: 1 }}>Next</Heading>
        {hasStart && (
          <Button variant="plain" onPress={start}>
            Start all
          </Button>
        )}
        {(hasPlan || canChangeAll) && (
          <MoreMenu title="All waiting videos">
            {hasPlan && <MenuButton onPress={plan}>Start later</MenuButton>}
            {canChangeAll && (
              <MenuButton onPress={() => void changeAll()}>Change all waiting videos</MenuButton>
            )}
          </MoreMenu>
        )}
      </View>
      <Stack gap={16} accessibilityLabel="Videos in the queue">
        {rows.map((row) =>
          'group' in row ? (
            <NextGroup key={`list ${row.group.id}`} row={row} queue={queue} />
          ) : (
            <NextRow key={row.item.id} {...row} />
          ),
        )}
      </Stack>
      {isMore && <Button onPress={() => setCount(count + SHOWN_ROWS)}>Show more</Button>}
    </Stack>
  )
}

/** Why the queue does not go on, and what the user can do. */
export function QueueNotices({ queue }: { queue: QueueState }) {
  const start = useStart()
  const problem = useQueueStore((state) => state.problem)
  const added = useAdded()
  // An open panel says itself what went wrong there.
  const isPanelOpen = useVideoStore(({ state }) => state.status !== 'empty')
  const { stop, isRunning, items, schedule } = queue
  return (
    <>
      {added && <Status numberOfLines={2}>{added}</Status>}
      {stop && !isRunning && items.some(({ state }) => state === 'waiting') && (
        <FailureReport
          failure={stop.failure}
          message={stop.message}
          {...stopOffer(queue, stop.failure, start)}
          onSignedIn={start}
        />
      )}
      <CutOffNotice />
      <ReminderNotices queue={queue} start={start} />
      {schedule && <ScheduleNotice schedule={schedule} />}
      <ScheduleDialog />
      <HoldNotice queue={queue} />
      {blockedTexts(queue).map(({ site, title, message }) => (
        <Notice key={site}>
          <Stack gap={2}>
            <Status isBold>{title}</Status>
            <Text>{message}</Text>
          </Stack>
        </Notice>
      ))}
      {problem && !isPanelOpen && <Alert>{problem}</Alert>}
    </>
  )
}

function HoldNotice({ queue }: { queue: QueueState }) {
  const allowData = useQueueStore((state) => state.allowData)
  const hold = holdTexts(queue)
  if (!hold) return null
  return (
    <Notice>
      <Status>{hold.message}</Status>
      <Text tone="muted" numberOfLines={2}>
        {hold.video}, {hold.size}
      </Text>
      {hold.canAllow && (
        <Wrap>
          <Button onPress={() => void allowData(hold.id)}>{ALLOW_DATA}</Button>
        </Wrap>
      )}
    </Notice>
  )
}
