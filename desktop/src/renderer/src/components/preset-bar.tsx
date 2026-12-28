import { useId } from 'react'
import { PRESET_NAME_LENGTH } from '@shared/facts/video/preset'
import type { Choices } from '@shared/ui/video/choices'
import { usePresets, type ChoicesFor, type NameForm } from '@shared/ui/video/preset-choices'
import { Button } from '@/components/ui/button'
import { Radio } from '@/components/ui/radio'
import { TextField } from '@/components/ui/text-field'

/** The choices that the user has saved under a name, each one press away. */
export function PresetBar({ choices, ...about }: ChoicesFor & { choices: Choices }) {
  const title = useId()
  const { rows, notes, canSave, beginNaming, form, reset } = usePresets(choices, about)
  if (rows.length === 0 && !canSave && !reset) return null
  return (
    <section aria-labelledby={title} className="w-full space-y-2">
      <h3 id={title} className="text-sm text-muted-foreground">
        Presets
      </h3>
      <div className="flex flex-wrap items-center gap-2">
        {rows.map(({ id, name, isChosen, choose }) => (
          <Button
            key={id}
            aria-pressed={isChosen}
            className="max-w-full whitespace-normal wrap-anywhere aria-pressed:bg-foreground aria-pressed:text-background"
            onClick={choose}
          >
            {name}
          </Button>
        ))}
      </div>
      {(reset || canSave) && (
        <div className="flex flex-wrap gap-x-5">
          {canSave && (
            <Button variant="link" onClick={beginNaming}>
              Save as preset
            </Button>
          )}
          {reset && (
            <Button variant="link" onClick={reset}>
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
      <div role="radiogroup" aria-label="Preset" className="-mx-3">
        {[...(none ? [{ ...none, id: '', name: 'None' }] : []), ...rows].map(
          ({ id, name, isChosen, choose }) => (
            <Radio
              key={id}
              name={group}
              isChosen={isChosen}
              onChoose={choose}
              className="rounded-md px-3 hover:bg-muted"
            >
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
