import { PRESET_NAME_LENGTH, presetText } from '@shared/facts/video/preset'
import { useAppStore } from '@shared/ui/app/app-store'
import { firstPresetsMissing, PRESETS_NOTE } from '@shared/ui/video/preset-choices'
import { usePresetStore } from '@shared/ui/video/preset-store'
import { GeneralQuality } from '@/components/general-quality'
import { Note, SettingLine } from '@/components/settings/line'
import { Button } from '@/components/ui/button'
import { LineButton } from '@/components/ui/line-button'
import { Panel, PanelTitle } from '@/components/ui/panel'
import { TextField } from '@/components/ui/text-field'

/** The presets in Settings, where they get another name and are deleted. */
export function PresetsLine() {
  const presets = useAppStore((state) => state.settings?.presets) ?? []
  const { open, bringBack } = usePresetStore()
  return (
    <SettingLine name="Presets" value={`${presets.length}`}>
      <Note>{PRESETS_NOTE}</Note>
      <ul aria-label="Presets" className="-mx-3">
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
      {firstPresetsMissing(presets).length > 0 && (
        <Button onClick={() => void bringBack()}>Bring back the first ones</Button>
      )}
    </SettingLine>
  )
}

export function PresetPanel() {
  const store = usePresetStore()
  const { changing, name, rename, problem, close, save, remove } = store
  if (!changing) return null
  return (
    <Panel
      label={changing.name}
      onClose={close}
      footer={
        <>
          {problem && (
            <p role="alert" className="text-destructive">
              {problem}
            </p>
          )}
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
      <PanelTitle title={changing.name} onClose={close} />
      <label className="grid gap-1">
        <span className="text-sm text-muted-foreground">Name of the preset</span>
        <TextField
          value={name}
          maxLength={PRESET_NAME_LENGTH}
          onChange={({ target }) => rename(target.value)}
        />
      </label>
      <GeneralQuality {...store} />
      <div>
        <Button onClick={() => void remove()}>Delete preset</Button>
      </div>
    </Panel>
  )
}
