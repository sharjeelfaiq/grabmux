import type { Settings } from '@shared/api'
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
import { Stack } from '../../ui/layout'
import { Select } from '../../ui/select'
import { Switch } from '../../ui/switch'
import { Text } from '../../ui/text'
import { Row } from '../../ui/rows/row'
import { Note, SettingLine } from '../../ui/rows/line'

interface SwitchRowProps {
  name: string
  note?: string
  isOn: boolean
  onChange: (isOn: boolean) => unknown
}
const SwitchRow = ({ name, note, isOn, onChange }: SwitchRowProps) => (
  <Row
    name={name}
    note={note}
    control={<Switch label={name} isOn={isOn} onChange={(isOn) => void onChange(isOn)} />}
  />
)

/** How the files are called, and into which folders they go. */
export function FileNames({ settings }: { settings: Settings }) {
  const setNaming = useAppStore((state) => state.setNaming)
  const name = FILE_NAMES.find(({ value }) => value === settings.fileName)?.label
  return (
    <SettingLine name="Names and folders" value={name}>
      <Stack gap={8}>
        <Select
          label="File names"
          options={FILE_NAMES}
          value={settings.fileName}
          onChange={(fileName) => void setNaming({ fileName })}
        />
        <Text>{nameExample(settings)}</Text>
        <Note>{NAMES_NOTE}</Note>
      </Stack>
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
        note="Android allows the day it was published only in Downloads. Elsewhere the file has the day of the download."
      >
        <Select
          label="Date of the file"
          options={FILE_DATES}
          value={settings.fileDate}
          onChange={(fileDate) => void setNaming({ fileDate })}
        />
      </Row>
    </SettingLine>
  )
}

/** What is written into the files, so that players can show it. */
export function InTheFile({ settings }: { settings: Settings }) {
  const { setFileDetails, setChapters, setCover } = useAppStore()
  const { fileDetails, chapters, soundCover, videoCover } = settings
  return (
    <SettingLine name="Inside the file" value={insideText(settings)}>
      <SwitchRow
        name="Details in the file"
        note={FILE_DETAILS_NOTE}
        isOn={fileDetails}
        onChange={setFileDetails}
      />
      <SwitchRow
        name="Chapters in the file"
        note={CHAPTERS_NOTE}
        isOn={chapters}
        onChange={setChapters}
      />
      <SwitchRow
        name="Cover of videos"
        isOn={videoCover}
        onChange={(videoCover) => setCover({ videoCover })}
      />
      <Row name="Cover of sound files" note={COVER_NOTE}>
        <Select
          label="Cover of sound files"
          options={SOUND_COVERS}
          value={soundCover}
          onChange={(soundCover) => void setCover({ soundCover })}
        />
      </Row>
    </SettingLine>
  )
}
