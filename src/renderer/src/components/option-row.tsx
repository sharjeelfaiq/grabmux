import { useId, type ReactNode } from 'react'

/** One line of choices with its name, below the list of qualities. */
export function OptionRow({ name, children }: { name: string; children: ReactNode }) {
  const id = useId()
  return (
    <div
      role="group"
      aria-labelledby={id}
      className="grid grid-cols-[80px_minmax(0,1fr)] items-baseline gap-x-4 px-4 py-2.5"
    >
      <p id={id} className="font-semibold">
        {name}
      </p>
      <div className="min-w-0">{children}</div>
    </div>
  )
}
