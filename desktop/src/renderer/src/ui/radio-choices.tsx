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
    <div
      role="radiogroup"
      aria-label={label}
      className="flex flex-wrap gap-1 rounded-lg bg-muted p-1"
    >
      {choices.map((choice) => (
        <label
          key={choice.label}
          className="relative grid min-h-9 flex-1 cursor-pointer place-items-center rounded-md px-3 font-semibold whitespace-nowrap hover:bg-muted-hover has-checked:bg-foreground has-checked:text-background has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
        >
          <input
            type="radio"
            name={name}
            checked={choice.value === chosen}
            onChange={() => onChange(choice.value)}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
          {choice.label}
        </label>
      ))}
    </div>
  )
}
