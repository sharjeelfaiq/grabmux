import { Row, Rows } from '@/components/rows'
import { Switch } from '@/components/ui/switch'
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
import { PickOne } from './pick-one'
import { SponsorSettings } from './sponsor-settings'
import { SubtitleSettings } from './subtitle-settings'

export function FileSettings() {
  const { settings, setNaming, setFileDetails, setChapters, setCover } = useAppStore()
  if (!settings) return null
  return (
    <Rows>
      <Row
        name="File names"
        note={NAMES_NOTE}
        control={
          <PickOne
            label="File names"
            choices={FILE_NAMES}
            chosen={settings.fileName}
            onChange={(fileName) => void setNaming({ fileName })}
          />
        }
      >
        <p>{nameExample(settings)}</p>
      </Row>
      {NAMING_SWITCHES.map(({ setting, name, note }) => (
        <Row
          key={setting}
          name={name}
          note={note}
          control={
            <Switch
              label={name}
              isOn={settings[setting]}
              onChange={(isOn) => void setNaming({ [setting]: isOn })}
            />
          }
        />
      ))}
      <Row
        name="Date of the file"
        note={'Windows shows it as "Date modified", and can sort by it.'}
        control={
          <PickOne
            label="Date of the file"
            choices={FILE_DATES}
            chosen={settings.fileDate}
            onChange={(fileDate) => void setNaming({ fileDate })}
          />
        }
      />
      <Row
        name="Details in the file"
        note={FILE_DETAILS_NOTE}
        control={
          <Switch
            label="Details in the file"
            isOn={settings.fileDetails}
            onChange={(isOn) => void setFileDetails(isOn)}
          />
        }
      />
      <Row
        name="Chapters in the file"
        note={CHAPTERS_NOTE}
        control={
          <Switch
            label="Chapters in the file"
            isOn={settings.chapters}
            onChange={(isOn) => void setChapters(isOn)}
          />
        }
      />
      <SponsorSettings />
      <SubtitleSettings settings={settings} />
      <Row
        name="Cover of sound files"
        note={COVER_NOTE}
        control={
          <PickOne
            label="Cover of sound files"
            choices={SOUND_COVERS}
            chosen={settings.soundCover}
            onChange={(soundCover) => void setCover({ soundCover })}
          />
        }
      />
      <Row
        name="Cover of videos"
        control={
          <Switch
            label="Cover of videos"
            isOn={settings.videoCover}
            onChange={(videoCover) => void setCover({ videoCover })}
          />
        }
      />
    </Rows>
  )
}
