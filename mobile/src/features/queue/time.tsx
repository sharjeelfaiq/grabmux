import { timeOfDayText } from '@shared/ui/common/date-text'
import engine from '../../../modules/grabmux-engine'
import { Stack } from '../../ui/layout'
import { ValueField } from '../../ui/select'
import { Text } from '../../ui/text'

interface TimeProps {
  name: string
  /** Like "02:30". */
  time: string
  onChange: (time: string) => void
}

/** A time of the day, which is chosen with Android's own clock. */
export function Time({ name, time, onChange }: TimeProps) {
  const ask = async () => {
    const chosen = await engine.pickTime(name, time)
    if (chosen) onChange(chosen)
  }
  return (
    <Stack gap={6}>
      <Text>{name}</Text>
      <ValueField
        accessibilityRole="button"
        label={name}
        value={timeOfDayText(time)}
        onPress={() => void ask()}
      />
    </Stack>
  )
}
