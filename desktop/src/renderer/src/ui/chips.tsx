import { growing, TickSign } from './choice'

interface ChipsProps<T> {
  /** Names the group for screen readers. */
  label: string
  choices: readonly { value: T; label: string }[]
  /** Null while none is chosen. */
  chosen: T | null
  onChange: (value: T) => void
}

/** Names of the user's own that change what is below them. */
export const Chips = <T extends string>({ label, choices, chosen, onChange }: ChipsProps<T>) => (
  <div role="group" aria-label={label} className="flex flex-wrap gap-2">
    {choices.map(({ value, label }) => (
      <button
        key={value}
        type="button"
        aria-pressed={value === chosen}
        onClick={() => onChange(value)}
        className="target relative flex min-h-8 max-w-full items-center gap-2 rounded-md border border-input px-3 py-1 text-left text-sm font-semibold wrap-anywhere hover:bg-muted active:rounded-sm aria-pressed:rounded-[16px] aria-pressed:border-chosen aria-pressed:bg-chosen"
      >
        {/* It takes no room while it is off, so the word stands in the middle. */}
        <TickSign {...growing(value === chosen)} className="grows data-off:absolute" />
        {label}
      </button>
    ))}
  </div>
)
