import { presetText } from '@shared/facts/video/preset'
import { useAppStore } from '@shared/ui/app/app-store'
import { firstPresetsMissing, PRESETS_NOTE } from '@shared/ui/video/preset-choices'
import { usePresetStore } from '@shared/ui/video/preset-store'
import { Button } from '../../ui/button'
import { Wrap } from '../../ui/layout'
import { LineButton } from '../../ui/rows/line-button'
import { Sheet, SheetTitle } from '../../ui/above/sheet'
import { Alert } from '../../ui/text'
import { GeneralQuality } from '../video/general-quality'
import { PresetName } from '../video/preset-bar'
import { Note, SettingLine } from '../../ui/rows/line'
import { Rows } from '../../ui/rows/group'

/** The presets in Settings, where they get another name and are deleted. */
export function PresetsLine() {
  const presets = useAppStore((state) => state.settings?.presets) ?? []
  const { open, bringBack } = usePresetStore()
  return (
    <SettingLine name="Presets" value={`${presets.length}`}>
      <Note>{PRESETS_NOTE}</Note>
      <Rows>
        {presets.map((preset) => (
          <LineButton
            key={preset.id}
            name={preset.name}
            value={presetText(preset)}
            label={`Change: ${preset.name}`}
            onPress={() => open(preset)}
          />
        ))}
      </Rows>
      {firstPresetsMissing(presets).length > 0 && (
        <Wrap>
          <Button onPress={() => void bringBack()}>Bring back the first ones</Button>
        </Wrap>
      )}
    </SettingLine>
  )
}

export function PresetPanel() {
  const store = usePresetStore()
  const { changing, isNew, name, rename, problem, close, save, remove } = store
  if (!changing) return null
  const title = isNew ? 'New preset' : changing.name
  return (
    <Sheet
      label={title}
      onClose={close}
      footer={
        <>
          {problem && <Alert>{problem}</Alert>}
          <Button
            variant="default"
            isLarge
            disabled={name.trim() === ''}
            onPress={() => void save()}
          >
            Save preset
          </Button>
        </>
      }
    >
      <SheetTitle title={title} onClose={close} />
      <PresetName name={name} onChange={rename} />
      <GeneralQuality {...store} />
      {!isNew && (
        <Wrap>
          <Button onPress={() => void remove()}>Delete preset</Button>
        </Wrap>
      )}
    </Sheet>
  )
}
