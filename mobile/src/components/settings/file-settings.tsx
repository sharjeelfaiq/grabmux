import { useAppStore } from '@shared/ui/app-store'
import {
  FILE_DATES,
  FILE_NAMES,
  nameExample,
  NAMES_NOTE,
  NAMING_SWITCHES,
} from '@shared/ui/naming-choices'
import {
  CHAPTERS_NOTE,
  COVER_NOTE,
  FILE_DETAILS_NOTE,
  SOUND_COVERS,
} from '@shared/ui/settings-choices'
import { Lines } from '../../ui/layout'
import { Select } from '../../ui/select'
import { Switch } from '../../ui/switch'
import { Text } from '../../ui/text'
import { Row } from '../rows'
import { SponsorSettings } from './sponsor-settings'
import { SubtitleLanguages, SubtitlePlace } from './subtitle-settings'

export function FileSettings() {
  const { settings, setNaming, setFileDetails, setChapters, setCover } = useAppStore()
  if (!settings) return null
  const { fileDetails, chapters, soundCover, videoCover } = settings
  const line = (name: string, isOn: boolean, set: (isOn: boolean) => unknown, note?: string) => (
    <Row
      key={name}
      name={name}
      note={note}
      control={<Switch label={name} isOn={isOn} onChange={(isOn) => void set(isOn)} />}
    />
  )
  return (
    <Lines>
      {[
        <Row key="names" name="File names" note={NAMES_NOTE}>
          <Select
            label="File names"
            options={FILE_NAMES}
            value={settings.fileName}
            onChange={(fileName) => void setNaming({ fileName })}
          />
          <Text>{nameExample(settings)}</Text>
        </Row>,
        ...NAMING_SWITCHES.map(({ setting, name, note }) =>
          line(name, settings[setting], (isOn) => setNaming({ [setting]: isOn }), note),
        ),
        <Row
          key="date"
          name="Date of the file"
          note="Android allows the day it was published only in Downloads. Elsewhere the file has the day of the download."
        >
          <Select
            label="Date of the file"
            options={FILE_DATES}
            value={settings.fileDate}
            onChange={(fileDate) => void setNaming({ fileDate })}
          />
        </Row>,
        line('Details in the file', fileDetails, setFileDetails, FILE_DETAILS_NOTE),
        line('Chapters in the file', chapters, setChapters, CHAPTERS_NOTE),
        <SponsorSettings key="sponsors" settings={settings} />,
        <SubtitleLanguages key="languages" settings={settings} />,
        <SubtitlePlace key="place" settings={settings} />,
        <Row key="sound" name="Cover of sound files" note={COVER_NOTE}>
          <Select
            label="Cover of sound files"
            options={SOUND_COVERS}
            value={soundCover}
            onChange={(soundCover) => void setCover({ soundCover })}
          />
        </Row>,
        line('Cover of videos', videoCover, (videoCover) => setCover({ videoCover })),
      ]}
    </Lines>
  )
}
