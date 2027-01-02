import { ChangeFolderButton, DriveNote, FolderWarning } from '@/features/files/save-folder'
import { FileNames, InTheFile } from './file-settings'
import { Row, SettingLine } from '../../ui/rows/line'
import { PickOne } from './pick-one'
import { KeptTexts } from './kept-texts'
import { PresetsLine } from './preset-settings'
import { SponsorSettings } from './sponsor-settings'
import { SubtitleSettings } from './subtitle-settings'
import { Block } from '@/ui/rows/block'
import { Connected } from '@/ui/connected'
import { useAppStore } from '@shared/ui/app/app-store'
import { defaultChoices } from '@shared/ui/video/preset-choices'
import { CONTAINER_CHOICES } from '@shared/ui/settings/settings-choices'

/** Where videos go, how good they are and what is in their files. */
export function SavingSettings() {
  const { settings, setDefaultContainer } = useAppStore()
  if (!settings) return null
  const usual = defaultChoices(settings)
  const quality = usual.options.find(({ value }) => value === usual.value)?.label
  return (
    <>
      <Block>
        <SettingLine
          name="Save to"
          value={settings.saveFolderFound ? settings.saveFolder : 'Not found'}
        >
          <p>{settings.saveFolder}</p>
          <FolderWarning />
          <DriveNote />
          <ChangeFolderButton />
        </SettingLine>
        <SettingLine name="Quality" value={quality}>
          <Row
            name="Default quality"
            note="If a video does not have the chosen resolution, Grabmux uses the next lower one and tells you before the download starts. If it has no M4A sound, the original format is used."
            control={
              <PickOne
                label="Default quality"
                choices={usual.options}
                chosen={usual.value}
                onChange={usual.choose}
              />
            }
          />
          <Row
            name="File type"
            note="Used for Best quality and for a chosen resolution."
            control={
              <Connected
                label="File type"
                choices={CONTAINER_CHOICES}
                chosen={settings.defaultContainer}
                onChange={(container) => void setDefaultContainer(container)}
              />
            }
          />
        </SettingLine>
        <PresetsLine />
      </Block>
      <Block>
        <FileNames settings={settings} />
        <InTheFile settings={settings} />
      </Block>
      <Block>
        <SubtitleSettings settings={settings} />
        <KeptTexts settings={settings} />
        <SponsorSettings settings={settings} />
      </Block>
    </>
  )
}
