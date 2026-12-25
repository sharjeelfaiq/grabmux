import { useAppStore } from '@shared/ui/app-store'
import {
  CHAPTERS_NOTE,
  COVER_NOTE,
  FILE_DETAILS_NOTE,
  SOUND_COVERS,
} from '@shared/ui/settings-choices'
import { Lines } from '../../ui/layout'
import { Select } from '../../ui/select'
import { Switch } from '../../ui/switch'
import { Row } from '../rows'

export function FileSettings() {
  const { settings, setFileDetails, setChapters, setCover } = useAppStore()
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
        line('Details in the file', fileDetails, setFileDetails, FILE_DETAILS_NOTE),
        line('Chapters in the file', chapters, setChapters, CHAPTERS_NOTE),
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
