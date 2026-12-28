import type { Settings } from '@shared/api'
import {
  setUsualPlace,
  USUAL_NOTE,
  USUAL_PLACES,
  usualLanguages,
  usualPlace,
} from '@shared/ui/text/subtitle-choices'
import { Row, SettingLine } from '@/components/settings/line'
import { Button } from '@/components/ui/button'
import { PickOne } from './pick-one'

/** The languages that the user always wants, and how their files are saved. */
export function SubtitleSettings({ settings }: { settings: Settings }) {
  const { chosen, others, add, remove } = usualLanguages(settings)
  return (
    <SettingLine
      name="Subtitles"
      value={chosen.map(({ name }) => name).join(', ') || 'Choose each time'}
    >
      <Row
        name="Subtitle languages"
        note={USUAL_NOTE}
        control={
          others.length > 0 && (
            <PickOne label="Add a subtitle language" choices={others} chosen="" onChange={add} />
          )
        }
      >
        {chosen.length > 0 && (
          <ul aria-label="Chosen subtitle languages">
            {chosen.map(({ code, name }) => (
              <li key={code} className="flex items-center justify-between gap-3">
                {name}
                <Button variant="plain" aria-label={`Remove ${name}`} onClick={() => remove(code)}>
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Row>
      <Row
        name="Place of subtitles"
        note="You can change it for each video. A file with only sound always gets them beside it."
        control={
          <PickOne
            label="Place of subtitles"
            choices={USUAL_PLACES}
            chosen={usualPlace(settings)}
            onChange={(place) => void setUsualPlace(place)}
          />
        }
      />
    </SettingLine>
  )
}
