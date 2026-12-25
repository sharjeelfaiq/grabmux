import { NativeSelect } from '@/components/ui/native-select'

interface PickOneProps<T extends string> {
  label: string
  choices: readonly { value: T; label: string }[]
  chosen: T
  onChange: (value: T) => void
}

/** A list to pick from, for choices whose names are too long to stand side by side. */
export function PickOne<T extends string>({ label, choices, chosen, onChange }: PickOneProps<T>) {
  return (
    <NativeSelect
      aria-label={label}
      value={chosen}
      onChange={({ target }) => {
        const picked = choices.find(({ value }) => value === target.value)
        if (picked) onChange(picked.value)
      }}
    >
      {choices.map(({ value, label }) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </NativeSelect>
  )
}
