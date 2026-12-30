import type { Video } from '@shared/api'
import type { Choices } from '@shared/ui/video/choices'
import { EXACT_NOTE, ONLY_WHOLE_NOTE, partChoices } from '@shared/ui/parts/part-choices'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Choice, ChoiceWords } from '../../ui/choice'
import { SwitchRow } from '../../ui/rows/line'
import { Status, Text } from '../../ui/text'
import { TextField } from '../../ui/text-field'
import { PartRange } from './part-range'
import { Rows } from '../../ui/rows/group'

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
      {pieces.map(({ name, suffix, remove, ...piece }, index) => (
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
              value={piece.start}
              placeholder="0:00"
              problem={piece.startProblem}
              onChange={piece.changeStart}
            />
            <Time
              name="End"
              suffix={suffix}
              value={piece.end}
              placeholder={end}
              problem={piece.endProblem}
              onChange={piece.changeEnd}
            />
          </View>
        </View>
      ))}
      {!problem && (
        <Text size="small" tone="muted">
          {note}
        </Text>
      )}
      {add && <Button onPress={add}>Add another part</Button>}
      {chapters.length > 0 && (
        <Rows accessibilityLabel="Chapters">
          {chapters.map(({ key, title, times, isChosen, toggle }) => (
            <Choice key={key} isMany isChosen={isChosen} onChoose={toggle}>
              <ChoiceWords name={title} end={times} />
            </Choice>
          ))}
        </Rows>
      )}
      {exact && (
        <SwitchRow
          name="Cut to the exact second"
          note={EXACT_NOTE}
          isOn={exact.isOn}
          onChange={exact.choose}
        />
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
  problem: string | null
  onChange: (text: string) => void
}

const Time = ({ name, suffix, value, placeholder, problem, onChange }: TimeProps) => (
  <View style={{ flex: 1 }}>
    <TextField
      label={name}
      spoken={`${name}${suffix}`}
      // The keys for numbers have no colon on every phone.
      inputMode="text"
      autoCorrect={false}
      value={value}
      placeholder={placeholder}
      onChangeText={onChange}
      problem={problem}
    />
  </View>
)
