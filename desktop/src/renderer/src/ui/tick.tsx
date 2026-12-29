interface TickProps {
  checked: boolean
  onChange: (checked: boolean) => void
}

/** A box to tick. The label around it names it. */
export function Tick({ checked, onChange }: TickProps) {
  return (
    <span className="relative grid size-6 shrink-0 place-items-center rounded-xs border-2 border-input has-checked:border-primary has-checked:bg-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
      <input
        type="checkbox"
        checked={checked}
        onChange={({ target }) => onChange(target.checked)}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
      {checked && (
        <svg
          width="14"
          height="14"
          viewBox="0 0 14 14"
          aria-hidden
          className="pointer-events-none text-primary-foreground"
        >
          <path d="M2 7.5 5.5 11 12 3.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
        </svg>
      )}
    </span>
  )
}
