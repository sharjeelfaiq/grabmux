import type { Settings } from '@shared/api'
import {
  setUsualPlace,
  USUAL_NOTE,
  USUAL_PLACES,
  usualLanguages,
  usualPlace,
} from '@shared/ui/subtitle-choices'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Select } from '../../ui/select'
import { Text } from '../../ui/text'
import { Row } from '../rows'

/** The languages that the user always wants. */
export function SubtitleLanguages({ settings }: { settings: Settings }) {
  const { chosen, others, add, remove } = usualLanguages(settings)
  return (
    <Row name="Subtitle languages" note={USUAL_NOTE}>
      {chosen.map(({ code, name }) => (
        <View key={code} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Text style={{ flex: 1 }}>{name}</Text>
          <Button isSmall accessibilityLabel={`Remove ${name}`} onPress={() => remove(code)}>
            Remove
          </Button>
        </View>
      ))}
      {others.length > 0 && (
        <Select label="Add a subtitle language" options={others} value="" onChange={add} />
      )}
    </Row>
  )
}

export const SubtitlePlace = ({ settings }: { settings: Settings }) => (
  <Row
    name="Place of subtitles"
    note="You can change it for each video. A file with only sound always gets them beside it."
  >
    <Select
      label="Place of subtitles"
      options={USUAL_PLACES}
      value={usualPlace(settings)}
      onChange={(place) => void setUsualPlace(place)}
    />
  </Row>
)
