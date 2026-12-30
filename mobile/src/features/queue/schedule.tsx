import { FUNCTIONS } from '@shared/facts/app/functions'
import type { QueueSchedule } from '@shared/api'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { scheduleTexts, useScheduleStore } from '@shared/ui/queue/schedule-store'
import { words } from '@shared/ui/common/words'
import { View } from 'react-native'
import { askForNotifications } from '../app/notification-permission'
import { Button } from '../../ui/button'
import { Dialog } from '../../ui/above/dialog'
import { Notice, Wrap } from '../../ui/layout'
import { Switch } from '../../ui/switch'
import { Alert, Text } from '../../ui/text'
import { AllowButton, NOT_EXACT, useExactStart } from '../app/exact-start'
import { Time } from './time'

/** When the queue starts or pauses by itself, or why it did not. */
export function ScheduleNotice({ schedule }: { schedule: QueueSchedule }) {
  const goOn = useQueueStore((state) => state.start)
  const { open, cancel } = useScheduleStore()
  const isExact = useExactStart()
  const { message, note, start, change, cancel: end } = scheduleTexts(schedule)
  const isRefused = schedule.phase === 'waiting' && !isExact
  return (
    <Notice>
      <Text isBold accessibilityLiveRegion="polite">
        {message}
      </Text>
      <Text>{isRefused ? NOT_EXACT : note}</Text>
      <Wrap>
        {isRefused && <AllowButton />}
        {start && (
          <Button variant="default" onPress={() => void askForNotifications().then(goOn)}>
            {start}
          </Button>
        )}
        {change && <Button onPress={open}>{change}</Button>}
        {end && <Button onPress={() => void cancel()}>{end}</Button>}
      </Wrap>
    </Notice>
  )
}

export function ScheduleDialog() {
  const { isOpen, start, pause, problem, choose, save, close } = useScheduleStore()
  if (!isOpen) return null
  return (
    <Dialog title={FUNCTIONS.startLater.name} onClose={close}>
      <Time name="Start at" time={start} onChange={(start) => choose({ start })} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Text style={{ flex: 1 }}>Pause at another time</Text>
        <Switch
          label="Pause at another time"
          isOn={pause !== null}
          onChange={(isOn) => choose({ pause: isOn ? '07:00' : null })}
        />
      </View>
      {pause !== null && (
        <Time name="Pause at" time={pause} onChange={(pause) => choose({ pause })} />
      )}
      <Text size="small" tone="muted">
        {words.untilStart}
      </Text>
      {problem && <Alert>{problem}</Alert>}
      <Button variant="default" onPress={() => void askForNotifications().then(save)}>
        Set time
      </Button>
      <Button onPress={close}>Cancel</Button>
    </Dialog>
  )
}
