import { useAppStore } from '@shared/ui/app/app-store'
import { defaultChoices } from '@shared/ui/video/preset-choices'
import { CONTAINER_CHOICES } from '@shared/ui/settings/settings-choices'
import { RadioChoices } from '../../ui/choice'
import { Stack, Wrap } from '../../ui/layout'
import { Select } from '../../ui/select'
import { Text } from '../../ui/text'
import { ChangeFolderButton, SaveFolderPath, useSaveFolder } from '../files/save-folder'
import { FileNames, InTheFile } from './file-settings'
import { Group } from '../../ui/rows/group'
import { Note, SettingLine } from '../../ui/rows/line'
import { KeptTexts } from './kept-texts'
import { PresetsLine } from './preset-settings'
import { SponsorSettings } from './sponsor-settings'
import { SubtitleSettings } from './subtitle-settings'

export function SavingSettings() {
  const { settings, setDefaultContainer } = useAppStore()
  const folder = useSaveFolder()
  if (!settings) return null
  const usual = defaultChoices(settings)
  const quality = usual.options.find(({ value }) => value === usual.value)?.label
  return (
    <Group title="Saving">
      <SettingLine name="Save to" value={settings.saveFolderFound === false ? 'Not found' : folder}>
        <SaveFolderPath />
        <Wrap>
          <ChangeFolderButton />
        </Wrap>
      </SettingLine>
      <SettingLine name="Quality" value={quality}>
        <Stack gap={8}>
          <Select
            label="Default quality"
            value={usual.value}
            options={usual.options}
            onChange={usual.choose}
          />
          <Note>
            If a video does not have the chosen resolution, Grabmux uses the next lower one and
            tells you before the download starts. If it has no M4A sound, the original format is
            used.
          </Note>
        </Stack>
        <Stack gap={8}>
          <Text isBold>File type</Text>
          <RadioChoices
            label="File type"
            choices={CONTAINER_CHOICES}
            chosen={settings.defaultContainer}
            onChange={(container) => void setDefaultContainer(container)}
          />
          <Note>Used for Best quality and for a chosen resolution.</Note>
        </Stack>
      </SettingLine>
      <PresetsLine />
      <FileNames settings={settings} />
      <InTheFile settings={settings} />
      <SubtitleSettings settings={settings} />
      <KeptTexts settings={settings} />
      <SponsorSettings settings={settings} />
    </Group>
  )
}
