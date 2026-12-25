import { Row, Rows } from '@/components/rows'
import { Switch } from '@/components/ui/switch'
import { useAppStore } from '@shared/ui/app-store'
import {
  CHAPTERS_NOTE,
  COVER_NOTE,
  FILE_DETAILS_NOTE,
  SOUND_COVERS,
} from '@shared/ui/settings-choices'
import { PickOne } from './pick-one'

export function FileSettings() {
  const { settings, setFileDetails, setChapters, setCover } = useAppStore()
  if (!settings) return null
  return (
    <Rows>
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
