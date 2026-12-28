import { useId } from 'react'
import { cn } from '@/lib/utils'

/** A word with a yellow line below it when it is chosen. */
const WORD =
  'relative flex h-10 items-center px-1 font-semibold whitespace-nowrap text-muted-foreground after:absolute after:inset-x-1 after:bottom-0 after:h-0.75 after:rounded-sm hover:text-foreground'

const CHOSEN = 'text-foreground after:bg-primary'

interface WordTabsProps<T> {
  /** Names the group for screen readers. */
  label: string
  choices: readonly { value: T; label: string }[]
  chosen: T
  onChange: (value: T) => void
}

/** What of a list is shown. */
export const WordTabs = <T extends string>({
  label,
  choices,
  chosen,
  onChange,
}: WordTabsProps<T>) => (
  <div role="group" aria-label={label} className="-ml-1 flex flex-wrap gap-x-4">
    {choices.map(({ value, label }) => (
      <button
        key={value}
        type="button"
        aria-pressed={value === chosen}
        onClick={() => onChange(value)}
        className={cn(WORD, value === chosen && CHOSEN)}
      >
        {label}
      </button>
    ))}
  </div>
)

/** The same for a choice, which the arrow keys can change. */
export function WordChoices<T>({ label, choices, chosen, onChange }: WordTabsProps<T>) {
  const name = useId()
  return (
    <div role="radiogroup" aria-label={label} className="-ml-1 flex flex-wrap gap-x-4">
      {choices.map((choice) => (
        <label
          key={choice.label}
          className={cn(
            WORD,
            'cursor-pointer rounded-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
            choice.value === chosen && CHOSEN,
          )}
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
