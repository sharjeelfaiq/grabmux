interface SwitchProps {
  label: string
  isOn: boolean
  onChange: (isOn: boolean) => void
}

export function Switch({ label, isOn, onChange }: SwitchProps) {
  return (
    <span className="relative inline-block h-7 w-11.5 shrink-0 rounded-[14px] bg-input transition-[background-color] duration-(--motion-short) has-checked:bg-mark has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        checked={isOn}
        onChange={({ target }) => onChange(target.checked)}
        className="peer absolute inset-0 size-full cursor-pointer opacity-0"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute top-1 left-1 size-5 rounded-full bg-tag-foreground transition-[translate,background-color] duration-[var(--motion-press),var(--motion-short)] ease-press peer-checked:translate-x-4.5 peer-checked:bg-mark-foreground"
      />
    </span>
  )
}
