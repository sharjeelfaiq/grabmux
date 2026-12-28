import type { ReactNode } from 'react'

interface ProblemProps {
  title: string
  message: string
  /** The buttons for what the user can do next. */
  children?: ReactNode
  /** What is seldom needed. */
  extra?: ReactNode
}

export function Problem({ title, message, children, extra }: ProblemProps) {
  return (
    <section role="alert">
      <h2 className="max-w-[28ch] text-xl leading-tight font-bold">{title}</h2>
      {message.split('\n').map((line) => (
        <p key={line} className="mt-2 max-w-[62ch]">
          {line}
        </p>
      ))}
      {children && <div className="mt-4 flex flex-wrap gap-2">{children}</div>}
      {extra}
    </section>
  )
}
