import type { Settings } from '@shared/api'
import { Note, Row, SettingLine, SwitchRow } from '@/components/settings/line'
import { PickOne } from '@/components/settings/pick-one'
import { useAppStore } from '@shared/ui/app/app-store'
import {
  FILE_DATES,
  FILE_NAMES,
  nameExample,
  NAMES_NOTE,
  NAMING_SWITCHES,
} from '@shared/ui/files/naming-choices'
import {
  CHAPTERS_NOTE,
  COVER_NOTE,
  FILE_DETAILS_NOTE,
  insideText,
  SOUND_COVERS,
} from '@shared/ui/settings/settings-choices'

/** How the files are called, and into which folders they go. */
export function FileNames({ settings }: { settings: Settings }) {
  const setNaming = useAppStore((state) => state.setNaming)
  return (
    <SettingLine
      name="Names and folders"
      value={FILE_NAMES.find(({ value }) => value === settings.fileName)?.label}
    >
      <Row
        name="File names"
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
        <Note>{NAMES_NOTE}</Note>
      </Row>
      {NAMING_SWITCHES.map(({ setting, name, note }) => (
        <SwitchRow
          key={setting}
          name={name}
          note={note}
          isOn={settings[setting]}
          onChange={(isOn) => setNaming({ [setting]: isOn })}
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
    </SettingLine>
  )
}

/** What is written into the files, so that players can show it. */
export function InTheFile({ settings }: { settings: Settings }) {
  const { setFileDetails, setChapters, setCover } = useAppStore()
  return (
    <SettingLine name="Inside the file" value={insideText(settings)}>
      <SwitchRow
        name="Details in the file"
        note={FILE_DETAILS_NOTE}
        isOn={settings.fileDetails}
        onChange={setFileDetails}
      />
      <SwitchRow
        name="Chapters in the file"
        note={CHAPTERS_NOTE}
        isOn={settings.chapters}
        onChange={setChapters}
      />
      <SwitchRow
        name="Cover of videos"
        isOn={settings.videoCover}
        onChange={(videoCover) => setCover({ videoCover })}
      />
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
    </SettingLine>
  )
}
