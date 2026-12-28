import { PRESET_NAME_LENGTH } from '@shared/facts/video/preset'
import type { Choices } from '@shared/ui/video/choices'
import { usePresets, type ChoicesFor, type NameForm } from '@shared/ui/video/preset-choices'
import { Button } from '../../ui/button'
import { Chips } from '../../ui/chips'
import { Choice } from '../../ui/choice'
import { Stack, Wrap } from '../../ui/layout'
import { Alert, Status, Text } from '../../ui/text'
import { TextField } from '../../ui/text-field'
import { Rows } from '../../ui/rows/group'

/** The choices that the user has saved under a name, each one press away. */
export function PresetBar({ choices, ...about }: ChoicesFor & { choices: Choices }) {
  const { rows, notes, canSave, beginNaming, form, reset } = usePresets(choices, about)
  if (rows.length === 0 && !canSave && !reset) return null
  return (
    <Stack gap={4}>
      <Text size="small" tone="muted" accessibilityRole="header">
        Presets
      </Text>
      {rows.length > 0 && (
        <Chips
          label="Presets"
          choices={rows.map((row) => ({ value: row, label: row.name }))}
          chosen={rows.find(({ isChosen }) => isChosen) ?? null}
          onChange={(row) => row.choose()}
        />
      )}
      <Wrap>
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

/** The same behind Options, one line each. */
export function PresetPicker({ choices, ...about }: ChoicesFor & { choices: Choices }) {
  const { rows, none, notes, canSave, beginNaming, form } = usePresets(choices, about)
  return (
    <>
      <Rows accessibilityRole="radiogroup" accessibilityLabel="Preset">
        {none && (
          <Choice isChosen={none.isChosen} onChoose={none.choose}>
            <Text>None</Text>
          </Choice>
        )}
        {rows.map(({ id, name, isChosen, choose }) => (
          <Choice key={id} isChosen={isChosen} onChoose={choose}>
            <Text style={{ flex: 1 }}>{name}</Text>
          </Choice>
        ))}
      </Rows>
      {canSave && <Button onPress={beginNaming}>Save as preset</Button>}
      {form && <Naming form={form} />}
      {notes.map((note) => (
        <Status key={note}>{note}</Status>
      ))}
    </>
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
