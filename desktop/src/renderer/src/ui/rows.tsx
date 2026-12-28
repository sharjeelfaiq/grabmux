import type { ReactNode } from 'react'

/** A list of facts, one below the other. */
export const Rows = ({ children }: { children: ReactNode }) => (
  <div className="space-y-4">{children}</div>
)

export const Row = ({ name, children }: { name: string; children: ReactNode }) => (
  <section aria-label={name} className="space-y-1 py-4 wrap-anywhere">
    <h2 className="font-semibold">{name}</h2>
    {children}
  </section>
)
