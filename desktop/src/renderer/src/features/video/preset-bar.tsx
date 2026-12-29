import { useId } from 'react'
import { PRESET_NAME_LENGTH } from '@shared/facts/video/preset'
import type { Choices } from '@shared/ui/video/choices'
import { usePresets, type ChoicesFor, type NameForm } from '@shared/ui/video/preset-choices'
import { Button } from '@/ui/button'
import { Chips } from '@/ui/chips'
import { Radio } from '@/ui/choice'
import { TextField } from '@/ui/text-field'

/** The choices that the user has saved under a name, each one press away. */
export function PresetBar({ choices, ...about }: ChoicesFor & { choices: Choices }) {
  const { rows, notes, canSave, beginNaming, form, reset } = usePresets(choices, about)
  if (rows.length === 0 && !canSave && !reset) return null
  return (
    <section className="w-full space-y-2">
      <h3 className="text-sm text-muted-foreground">Presets</h3>
      {rows.length > 0 && (
        <Chips
          label="Presets"
          choices={rows.map(({ id, name }) => ({ value: id, label: name }))}
          chosen={rows.find(({ isChosen }) => isChosen)?.id ?? null}
          onChange={(chosen) => rows.find(({ id }) => id === chosen)?.choose()}
        />
      )}
      {(reset || canSave) && (
        <div className="-ml-3 flex flex-wrap">
          {canSave && (
            <Button variant="plain" onClick={beginNaming}>
              Save as preset
            </Button>
          )}
          {reset && (
            <Button variant="plain" onClick={reset}>
              Reset choices
            </Button>
          )}
        </div>
      )}
      {form && <Naming form={form} />}
      {notes.map((note) => (
        <p key={note} role="status">
          {note}
        </p>
      ))}
    </section>
  )
}

/** The same behind Options, one line each. */
export function PresetPicker({ choices, ...about }: ChoicesFor & { choices: Choices }) {
  const group = useId()
  const { rows, none, notes, canSave, beginNaming, form } = usePresets(choices, about)
  return (
    <>
      <div role="radiogroup" aria-label="Preset" className="space-y-0.5">
        {[...(none ? [{ ...none, id: '', name: 'None' }] : []), ...rows].map(
          ({ id, name, isChosen, choose }) => (
            <Radio key={id} name={group} isChosen={isChosen} onChoose={choose}>
              <span className="min-w-0 wrap-anywhere">{name}</span>
            </Radio>
          ),
        )}
      </div>
      {canSave && (
        <Button className="self-start" onClick={beginNaming}>
          Save as preset
        </Button>
      )}
      {form && <Naming form={form} />}
      {notes.map((note) => (
        <p key={note} role="status">
          {note}
        </p>
      ))}
    </>
  )
}

function Naming({ form }: { form: NameForm }) {
  const { name, problem, note, button, canSave, change, save, cancel } = form
  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <label className="grid gap-1">
        <span className="text-sm text-muted-foreground">Name of the preset</span>
        <TextField
          autoFocus
          value={name}
          maxLength={PRESET_NAME_LENGTH}
          onChange={({ target }) => change(target.value)}
        />
      </label>
      {note && <p>{note}</p>}
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!canSave}>
          {button}
        </Button>
        <Button onClick={cancel}>Cancel</Button>
      </div>
    </form>
  )
}
