import type { ReactNode } from 'react'

interface NamedProps {
  name: string
  children: ReactNode
}

/** A control on the right, and at its left what is chosen with it. The control has a label itself. */
export const Named = ({ name, children }: NamedProps) => (
  <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
    <span aria-hidden className="font-semibold">
      {name}
    </span>
    {children}
  </div>
)
