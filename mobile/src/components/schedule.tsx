import type { QueueSchedule } from '@shared/api'
import { useQueueStore } from '@shared/ui/queue-store'
import { scheduleTexts, useScheduleStore } from '@shared/ui/schedule-store'
import { words } from '@shared/ui/words'
import { useEffect, useState } from 'react'
import { AppState, View } from 'react-native'
import engine from '../../modules/grabmux-engine'
import { askForNotifications } from '../store/notification-permission'
import { Button } from '../ui/button'
import { Dialog } from '../ui/dialog'
import { Notice, Wrap } from '../ui/layout'
import { Select } from '../ui/select'
import { Switch } from '../ui/switch'
import { Alert, Text } from '../ui/text'

/** Whether Android lets Grabmux start at a time. The user may change it in another app. */
function useExactStart(): boolean {
  const [isAllowed, setIsAllowed] = useState(true)
  useEffect(() => {
    const look = () => void engine.canStartOnTime().then(setIsAllowed, () => undefined)
    look()
    const change = AppState.addEventListener('change', (state) => state === 'active' && look())
    return () => change.remove()
  }, [])
  return isAllowed
}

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
      <Text>
        {isRefused
          ? 'Android has not allowed Grabmux to start by itself. Without that, a notification reminds you at about this time.'
          : note}
      </Text>
      <Wrap>
        {isRefused && (
          <Button variant="default" onPress={() => void engine.askToStartOnTime()}>
            Allow in Android
          </Button>
        )}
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

const twoDigits = (number: number) => `${number}`.padStart(2, '0')
const HOURS = Array.from({ length: 24 }, (_, hour) => ({
  value: twoDigits(hour),
  // As this phone writes it, such as "2 AM" or "02".
  label: new Date(2026, 0, 1, hour).toLocaleTimeString([], { hour: 'numeric' }),
}))
const MINUTES = Array.from({ length: 12 }, (_, index) => twoDigits(index * 5)).map((value) => ({
  value,
  label: value,
}))

interface TimeProps {
  name: string
  time: string
  onChange: (time: string) => void
}

function Time({ name, time, onChange }: TimeProps) {
  const [hour = '00', minute = '00'] = time.split(':')
  return (
    <View style={{ gap: 6 }}>
      <Text>{name}</Text>
      <Wrap>
        <Select
          label={`${name}, hour`}
          options={HOURS}
          value={hour}
          onChange={(hour) => onChange(`${hour}:${minute}`)}
        />
        <Select
          label={`${name}, minute`}
          options={MINUTES}
          value={minute}
          onChange={(minute) => onChange(`${hour}:${minute}`)}
        />
      </Wrap>
    </View>
  )
}

export function ScheduleDialog() {
  const { isOpen, start, pause, problem, choose, save, close } = useScheduleStore()
  if (!isOpen) return null
  return (
    <Dialog title="Start the queue later" onClose={close}>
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
