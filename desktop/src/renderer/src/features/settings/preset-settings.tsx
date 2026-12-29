import { PRESET_NAME_LENGTH, presetText } from '@shared/facts/video/preset'
import { useAppStore } from '@shared/ui/app/app-store'
import { firstPresetsMissing, PRESETS_NOTE } from '@shared/ui/video/preset-choices'
import { usePresetStore } from '@shared/ui/video/preset-store'
import { GeneralQuality } from '@/features/video/general-quality'
import { Note, SettingLine } from '../../ui/line'
import { Button } from '@/ui/button'
import { LineButton } from '@/ui/line-button'
import { Panel, PanelTitle } from '@/ui/panel'
import { Field } from '@/ui/text-field'

/** The presets in Settings, where they get another name and are deleted. */
export function PresetsLine() {
  const presets = useAppStore((state) => state.settings?.presets) ?? []
  const { open, bringBack } = usePresetStore()
  return (
    <SettingLine
      name="Presets"
      value={`${presets.length}`}
      rows={
        <ul aria-label="Presets" className="flex flex-col gap-0.5">
          {presets.map((preset) => (
            <li key={preset.id}>
              <LineButton
                name={preset.name}
                value={presetText(preset)}
                aria-label={`Change: ${preset.name}`}
                onClick={() => open(preset)}
              />
            </li>
          ))}
        </ul>
      }
    >
      <Note>{PRESETS_NOTE}</Note>
      {firstPresetsMissing(presets).length > 0 && (
        <Button onClick={() => void bringBack()}>Bring back the first ones</Button>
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
    <Panel
      label={title}
      onClose={close}
      footer={
        <>
          <Button
            variant="default"
            size="large"
            disabled={name.trim() === ''}
            onClick={() => void save()}
          >
            Save preset
          </Button>
        </>
      }
    >
      <PanelTitle title={title} onClose={close} />
      <Field
        label="Name of the preset"
        value={name}
        maxLength={PRESET_NAME_LENGTH}
        problem={problem}
        onChange={({ target }) => rename(target.value)}
      />
      <GeneralQuality {...store} />
      {!isNew && (
        <div>
          <Button onClick={() => void remove()}>Delete preset</Button>
        </div>
      )}
    </Panel>
  )
}
