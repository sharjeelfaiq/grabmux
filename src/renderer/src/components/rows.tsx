import type { ReactNode } from 'react'

/** A list of names with their values, used by Settings and About. */
export function Rows({ children }: { children: ReactNode }) {
  return <dl className="divide-y divide-border">{children}</dl>
}

export function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[104px_minmax(0,1fr)] items-baseline gap-4 py-4 first:pt-1 md:grid-cols-[168px_minmax(0,1fr)]">
      <dt className="font-semibold">{name}</dt>
      <dd className="space-y-1 break-words">{children}</dd>
    </div>
  )
}

/** Text with its button or link on the right, or below it where there is no room. */
export function WithAction({ children, action }: { children: ReactNode; action: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="min-w-0 flex-1 basis-56">{children}</div>
      <div className="flex shrink-0 flex-wrap gap-2">{action}</div>
    </div>
  )
}
