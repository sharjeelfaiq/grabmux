import type { ReactNode } from 'react'

/** A list of settings or facts, one below the other. */
export const Rows = ({ children }: { children: ReactNode }) => (
  <div className="divide-y divide-border border-y border-border">{children}</div>
)

interface RowProps {
  name: string
  /** What it means, in small letters. */
  note?: ReactNode
  /** Stands on the right, or below where there is no room. */
  control?: ReactNode
  children?: ReactNode
}

export function Row({ name, note, control, children }: RowProps) {
  return (
    <section aria-label={name} className="py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h3 className="font-semibold">{name}</h3>
        {control && <div className="flex max-w-full flex-wrap gap-2">{control}</div>}
      </div>
      {children && <div className="mt-1 space-y-1 wrap-anywhere">{children}</div>}
      {note && <p className="mt-1 max-w-[62ch] text-sm text-muted-foreground">{note}</p>}
    </section>
  )
}

/** A page below the link field, in a width that is easy to read. */
export function TextPage({
  title,
  before,
  children,
}: {
  title: string
  before?: ReactNode
  children: ReactNode
}) {
  return (
    <main className="min-h-0 flex-1 overflow-auto px-4 pb-7 md:px-7">
      <div className="max-w-180">
        {before}
        <h1 className="mt-1 mb-4 text-[26px] leading-tight font-bold">{title}</h1>
        {children}
      </div>
    </main>
  )
}
