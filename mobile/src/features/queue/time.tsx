import { View } from 'react-native'
import { Wrap } from '../../ui/layout'
import { Select } from '../../ui/select'
import { Text } from '../../ui/text'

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

/** A time of the day, in steps of five minutes. */
export function Time({ name, time, onChange }: TimeProps) {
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
