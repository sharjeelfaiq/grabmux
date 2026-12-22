import type { ReactNode } from 'react'

/** A list of names with their values, used by Settings and About. */
export function Rows({ children }: { children: ReactNode }) {
  return <dl className="divide-y divide-border">{children}</dl>
}

export function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[140px_minmax(0,1fr)] gap-6 py-5 first:pt-0 md:grid-cols-[200px_minmax(0,1fr)]">
      <dt className="font-semibold">{name}</dt>
      <dd className="space-y-1 break-words">{children}</dd>
    </div>
  )
}
