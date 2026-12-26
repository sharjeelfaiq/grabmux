import { presetText } from '@shared/preset'
import { useAppStore } from '@shared/ui/app-store'
import { firstPresetsMissing, PRESETS_NOTE } from '@shared/ui/preset-choices'
import { usePresetStore } from '@shared/ui/preset-store'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Wrap } from '../../ui/layout'
import { Sheet, SheetTitle } from '../../ui/sheet'
import { Alert, Text } from '../../ui/text'
import { GeneralQuality } from '../general-quality'
import { PresetName } from '../preset-bar'
import { Row } from '../rows'

/** The presets in Settings, where they get another name and are deleted. */
export function PresetsRow() {
  const presets = useAppStore((state) => state.settings?.presets) ?? []
  const { open, bringBack } = usePresetStore()
  return (
    <Row name="Presets" note={PRESETS_NOTE}>
      {presets.map((preset) => (
        <View key={preset.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text>{preset.name}</Text>
            <Text size="small" tone="muted">
              {presetText(preset)}
            </Text>
          </View>
          <Button
            isSmall
            accessibilityLabel={`Change: ${preset.name}`}
            onPress={() => open(preset)}
          >
            Change
          </Button>
        </View>
      ))}
      {firstPresetsMissing(presets).length > 0 && (
        <Wrap>
          <Button onPress={() => void bringBack()}>Bring back the first ones</Button>
        </Wrap>
      )}
    </Row>
  )
}

export function PresetPanel() {
  const store = usePresetStore()
  const { changing, name, rename, problem, close, save, remove } = store
  if (!changing) return null
  return (
    <Sheet
      label={changing.name}
      onClose={close}
      footer={
        <>
          {problem && <Alert>{problem}</Alert>}
          <Button variant="default" disabled={name.trim() === ''} onPress={() => void save()}>
            Save preset
          </Button>
        </>
      }
    >
      <SheetTitle title={changing.name}>
        <Button isSmall onPress={close}>
          Close
        </Button>
      </SheetTitle>
      <PresetName name={name} onChange={rename} />
      <GeneralQuality {...store} />
      <Wrap>
        <Button onPress={() => void remove()}>Delete preset</Button>
      </Wrap>
    </Sheet>
  )
}
