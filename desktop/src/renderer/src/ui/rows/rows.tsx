import type { ReactNode } from 'react'
import { BLOCK, RowBox } from './block'

interface FactsProps {
  name: string
  children: ReactNode
  /** Lines that belong to it. */
  lines?: ReactNode
}

/** Something to read, with its own heading. */
export const Facts = ({ name, children, lines }: FactsProps) => (
  <section aria-label={name} className={BLOCK}>
    <RowBox className="space-y-1 wrap-anywhere">
      <h2 className="font-semibold">{name}</h2>
      {children}
    </RowBox>
    {lines}
  </section>
)
