import { ChangeFolderButton, FolderWarning } from '@/components/save-folder'
import { FileNames, InTheFile } from '@/components/settings/file-settings'
import { Row, SettingLine } from '@/components/settings/line'
import { PickOne } from '@/components/settings/pick-one'
import { PresetsLine } from '@/components/settings/preset-settings'
import { SponsorSettings } from '@/components/settings/sponsor-settings'
import { SubtitleSettings } from '@/components/settings/subtitle-settings'
import { RadioChoices } from '@/components/ui/radio-choices'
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
      <SettingLine
        name="Save to"
        value={settings.saveFolderFound ? settings.saveFolder : 'Not found'}
      >
        <p>{settings.saveFolder}</p>
        <FolderWarning />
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
            <RadioChoices
              label="File type"
              choices={CONTAINER_CHOICES}
              chosen={settings.defaultContainer}
              onChange={(container) => void setDefaultContainer(container)}
            />
          }
        />
      </SettingLine>
      <PresetsLine />
      <FileNames settings={settings} />
      <InTheFile settings={settings} />
      <SubtitleSettings settings={settings} />
      <SponsorSettings settings={settings} />
    </>
  )
}
