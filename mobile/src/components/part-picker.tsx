import type { Video } from '@shared/api'
import type { Choices } from '@shared/ui/choices'
import { EXACT_NOTE, ONLY_WHOLE_NOTE, partChoices } from '@shared/ui/part-choices'
import { View } from 'react-native'
import { Button } from '../ui/button'
import { Choice } from '../ui/choice'
import { Lines } from '../ui/layout'
import { Switch } from '../ui/switch'
import { Alert, Status, Text } from '../ui/text'
import { TextField } from '../ui/text-field'
import { PartRange } from './part-range'

interface PartPickerProps {
  video: Video
  choices: Choices
  /** Several parts become several files, which one download in the queue cannot be. */
  hasSeveral: boolean
}

/** The step where the user chooses what to save of a video. */
export function PartPicker({ video, choices, hasSeveral }: PartPickerProps) {
  const part = partChoices(video, choices, hasSeveral)
  const { pieces, range, chapters, end, add, exact, problem, note } = part
  return (
    <>
      {range && <PartRange {...range} />}
      {pieces.map(({ name, suffix, start, end: last, remove, changeStart, changeEnd }, index) => (
        <View key={index} style={{ gap: 6 }}>
          {(name ?? remove) && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Text isBold style={{ flex: 1 }}>
                {name}
              </Text>
              {remove && (
                <Button isSmall accessibilityLabel={`Remove part ${index + 1}`} onPress={remove}>
                  Remove
                </Button>
              )}
            </View>
          )}
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Time
              name="Start"
              suffix={suffix}
              value={start}
              placeholder="0:00"
              onChange={changeStart}
            />
            <Time name="End" suffix={suffix} value={last} placeholder={end} onChange={changeEnd} />
          </View>
        </View>
      ))}
      {problem ? (
        <Alert>{problem}</Alert>
      ) : (
        <Text size="small" tone="muted">
          {note}
        </Text>
      )}
      {add && <Button onPress={add}>Add another part</Button>}
      {chapters.length > 0 && (
        <Lines accessibilityLabel="Chapters">
          {chapters.map(({ key, title, times, isChosen, toggle }) => (
            <Choice key={key} isMany isChosen={isChosen} onChoose={toggle}>
              <Text style={{ flex: 1 }}>{title}</Text>
              <Text size="small" tone="muted">
                {times}
              </Text>
            </Choice>
          ))}
        </Lines>
      )}
      {exact && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View style={{ flex: 1 }}>
            <Text isBold>Cut to the exact second</Text>
            <Text size="small" tone="muted">
              {EXACT_NOTE}
            </Text>
          </View>
          <Switch label="Cut to the exact second" isOn={exact.isOn} onChange={exact.choose} />
        </View>
      )}
      {video.isOnlyWhole && <Status>{ONLY_WHOLE_NOTE}</Status>}
    </>
  )
}

interface TimeProps {
  name: string
  suffix: string
  value: string
  placeholder: string
  onChange: (text: string) => void
}

const Time = ({ name, suffix, value, placeholder, onChange }: TimeProps) => (
  <View style={{ flex: 1, gap: 4 }}>
    <Text size="small" tone="muted">
      {name}
    </Text>
    <TextField
      accessibilityLabel={`${name}${suffix}`}
      // The keys for numbers have no colon on every phone.
      inputMode="text"
      autoCorrect={false}
      value={value}
      placeholder={placeholder}
      onChangeText={onChange}
    />
  </View>
)
