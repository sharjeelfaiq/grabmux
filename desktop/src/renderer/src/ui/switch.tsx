interface SwitchProps {
  label: string
  isOn: boolean
  onChange: (isOn: boolean) => void
}

/** Something that is on or off. The size of its knob says it too, for people who see colours poorly. */
export function Switch({ label, isOn, onChange }: SwitchProps) {
  return (
    <span className="relative inline-block h-8 w-13 shrink-0 rounded-[16px] border-2 border-input transition-[background-color,border-color] duration-(--motion-short) has-checked:border-mark has-checked:bg-mark">
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        checked={isOn}
        onChange={({ target }) => onChange(target.checked)}
        className="inner peer absolute -inset-0.5 h-8 w-13 cursor-pointer opacity-0"
      />
      {/* As large as while it is pressed: 28. It is 16 when it is off, and 24 when it is on. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 size-7 scale-[calc(16/28)] rounded-full bg-input transition-[translate,scale,background-color] duration-[var(--motion-press),var(--motion-press),var(--motion-short)] ease-press peer-checked:translate-x-5 peer-checked:scale-[calc(24/28)] peer-checked:bg-mark-foreground peer-active:scale-100"
      />
    </span>
  )
}
