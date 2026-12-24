import type { ReactNode } from 'react'

interface ProblemProps {
  title: string
  message: string
  /** The buttons for what the user can do next. */
  children?: ReactNode
  /** What is seldom needed, below a line. */
  extra?: ReactNode
}

export function Problem({ title, message, children, extra }: ProblemProps) {
  return (
    <section role="alert">
      <h2 className="max-w-[24ch] font-display text-[26px] leading-[1.1] font-semibold md:text-4xl">
        {title}
      </h2>
      <p className="mt-3 max-w-[62ch] md:text-[17px]">{message}</p>
      {children && <div className="mt-5 flex flex-wrap gap-2">{children}</div>}
      {extra && (
        <div className="mt-6 flex flex-wrap items-center gap-x-2 border-t border-border pt-3">
          {extra}
        </div>
      )}
    </section>
  )
}
