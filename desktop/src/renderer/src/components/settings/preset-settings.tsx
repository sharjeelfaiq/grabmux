import { PRESET_NAME_LENGTH, presetText } from '@shared/preset'
import { useAppStore } from '@shared/ui/app-store'
import { firstPresetsMissing, PRESETS_NOTE } from '@shared/ui/preset-choices'
import { usePresetStore } from '@shared/ui/preset-store'
import { GeneralQuality } from '@/components/general-quality'
import { Row } from '@/components/rows'
import { Button } from '@/components/ui/button'
import { Panel, PanelTitle } from '@/components/ui/panel'
import { TextField } from '@/components/ui/text-field'

/** The presets in Settings, where they get another name and are deleted. */
export function PresetsRow() {
  const presets = useAppStore((state) => state.settings?.presets) ?? []
  const { open, bringBack } = usePresetStore()
  return (
    <Row
      name="Presets"
      note={PRESETS_NOTE}
      control={
        firstPresetsMissing(presets).length > 0 && (
          <Button onClick={() => void bringBack()}>Bring back the first ones</Button>
        )
      }
    >
      <ul aria-label="Presets" className="divide-y divide-border">
        {presets.map((preset) => (
          <li key={preset.id} className="flex items-center justify-between gap-4 py-2">
            <div className="min-w-0">
              <p>{preset.name}</p>
              <p className="text-sm text-muted-foreground">{presetText(preset)}</p>
            </div>
            <Button aria-label={`Change: ${preset.name}`} onClick={() => open(preset)}>
              Change
            </Button>
          </li>
        ))}
      </ul>
    </Row>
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
      <PanelTitle title={changing.name}>
        <Button onClick={close}>Close</Button>
      </PanelTitle>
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
