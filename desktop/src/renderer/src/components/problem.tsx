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
      <h2 className="max-w-[28ch] text-[22px] leading-tight font-bold">{title}</h2>
      {message.split('\n').map((line) => (
        <p key={line} className="mt-2 max-w-[62ch]">
          {line}
        </p>
      ))}
      {children && <div className="mt-4 flex flex-wrap gap-2">{children}</div>}
      {extra && (
        <div className="mt-5 flex flex-wrap items-center gap-x-5 border-t border-border pt-3">
          {extra}
        </div>
      )}
    </section>
  )
}
