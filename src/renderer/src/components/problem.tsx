import type { ReactNode } from 'react'

interface ProblemProps {
  title: string
  message: string
  /** The buttons for what the user can do next. */
  children?: ReactNode
}

export function Problem({ title, message, children }: ProblemProps) {
  return (
    <section role="alert" className="border-l-4 border-destructive pl-5">
      <h2 className="font-display text-[26px] leading-tight font-semibold">{title}</h2>
      <p className="mt-2 max-w-[62ch]">{message}</p>
      {children && <div className="mt-5 flex flex-wrap gap-2">{children}</div>}
    </section>
  )
}
