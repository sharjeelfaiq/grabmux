import { useId } from 'react'

interface RadioChoicesProps<T> {
  /** Names the group for screen readers. */
  label: string
  choices: readonly { value: T; label: string }[]
  chosen: T
  onChange: (value: T) => void
}

/** A few choices on one line, all in view. */
export function RadioChoices<T>({ label, choices, chosen, onChange }: RadioChoicesProps<T>) {
  const name = useId()
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-x-6">
      {choices.map((choice) => (
        <label key={choice.label} className="flex items-baseline gap-3 py-1">
          <input
            type="radio"
            name={name}
            checked={choice.value === chosen}
            onChange={() => onChange(choice.value)}
            className="size-4.5 self-center accent-mark"
          />
          {choice.label}
        </label>
      ))}
    </div>
  )
}
