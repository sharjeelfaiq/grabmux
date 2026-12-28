import type { Video } from '@shared/api'
import type { Choices } from '@shared/ui/video/choices'
import { soundList } from '@shared/ui/video/sound-choices'
import { View } from 'react-native'
import { Choice } from '../../ui/choice'
import { Text } from '../../ui/text'

interface SoundPickerProps {
  video: Video
  choices: Choices
}

/** The languages in which this video can be heard. */
export function SoundPicker({ video, choices }: SoundPickerProps) {
  const { rows, isOne, note } = soundList(video, choices)
  return (
    <>
      <Text size="small" tone="muted">
        {note}
      </Text>
      <View accessibilityLabel="Languages of the sound">
        {rows.map(({ id, name, size, isChosen, toggle }) => (
          <Choice key={id} isMany={!isOne} isChosen={isChosen} onChoose={toggle}>
            <Text style={{ flex: 1 }}>{name}</Text>
            <Text size="small" tone="muted">
              {size}
            </Text>
          </Choice>
        ))}
      </View>
    </>
  )
}
