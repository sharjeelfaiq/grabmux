import type { Settings } from '@shared/api'
import {
  setUsualPlace,
  USUAL_NOTE,
  USUAL_PLACES,
  usualLanguages,
  usualPlace,
} from '@shared/ui/text/subtitle-choices'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Select } from '../../ui/select'
import { Text } from '../../ui/text'
import { Row } from '../../ui/rows/row'
import { Note, SettingLine } from '../../ui/rows/line'

/** The languages that the user always wants, and where the subtitles go. */
export function SubtitleSettings({ settings }: { settings: Settings }) {
  const { chosen, others, add, remove } = usualLanguages(settings)
  return (
    <SettingLine
      name="Subtitles"
      value={chosen.map(({ name }) => name).join(', ') || 'Choose each time'}
    >
      <Note>{USUAL_NOTE}</Note>
      {chosen.map(({ code, name }) => (
        <View key={code} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Text style={{ flex: 1 }}>{name}</Text>
          <Button
            variant="plain"
            accessibilityLabel={`Remove ${name}`}
            onPress={() => remove(code)}
          >
            Remove
          </Button>
        </View>
      ))}
      {others.length > 0 && (
        <Select label="Add a subtitle language" options={others} value="" onChange={add} />
      )}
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
    </SettingLine>
  )
}
