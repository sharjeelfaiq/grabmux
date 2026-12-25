import { PRESET_NAME_LENGTH } from '@shared/preset'
import type { Choices } from '@shared/ui/choices'
import { usePresets, type ChoicesFor, type NameForm } from '@shared/ui/preset-choices'
import { Button } from '../ui/button'
import { Stack, Wrap } from '../ui/layout'
import { Alert, Status, Text } from '../ui/text'
import { TextField } from '../ui/text-field'

/** The choices that the user has saved under a name, each one press away. */
export function PresetBar({ choices, ...about }: ChoicesFor & { choices: Choices }) {
  const { rows, notes, canSave, beginNaming, form, reset } = usePresets(choices, about)
  if (rows.length === 0 && !canSave && !reset) return null
  return (
    <Stack gap={4}>
      <Text size="small" tone="muted" accessibilityRole="header">
        Presets
      </Text>
      <Wrap>
        {rows.map(({ id, name, isChosen, choose }) => (
          <Button key={id} isSmall isOn={isChosen} onPress={choose}>
            {name}
          </Button>
        ))}
        {canSave && (
          <Button isSmall variant="link" onPress={beginNaming}>
            Save as preset
          </Button>
        )}
        {reset && (
          <Button isSmall variant="link" onPress={reset}>
            Reset choices
          </Button>
        )}
      </Wrap>
      {form && <Naming form={form} />}
      {notes.map((note) => (
        <Status key={note}>{note}</Status>
      ))}
    </Stack>
  )
}

function Naming({ form }: { form: NameForm }) {
  const { name, problem, note, button, canSave, change, save, cancel } = form
  return (
    <Stack gap={8}>
      <PresetName name={name} onChange={change} />
      {note && <Text>{note}</Text>}
      {problem && <Alert>{problem}</Alert>}
      <Wrap>
        <Button disabled={!canSave} onPress={() => void save()}>
          {button}
        </Button>
        <Button onPress={cancel}>Cancel</Button>
      </Wrap>
    </Stack>
  )
}

/** The field for the name, also in Settings. */
export const PresetName = ({
  name,
  onChange,
}: {
  name: string
  onChange: (name: string) => void
}) => (
  <Stack gap={4}>
    <Text size="small" tone="muted">
      Name of the preset
    </Text>
    <TextField
      accessibilityLabel="Name of the preset"
      value={name}
      maxLength={PRESET_NAME_LENGTH}
      onChangeText={onChange}
    />
  </Stack>
)
