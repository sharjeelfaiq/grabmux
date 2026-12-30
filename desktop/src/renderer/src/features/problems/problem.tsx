import type { ReactNode } from 'react'
import { ProblemSign } from '@/ui/notice'

interface ProblemProps {
  title: string
  /** Then the panel around it shows this title already, but a screen reader says only what is new in here. */
  isInPanel?: boolean | undefined
  message: string
  /** More sentences about it. */
  notes?: ReactNode
  /** The buttons for what the user can do next. */
  children?: ReactNode
  /** What is seldom needed. */
  extra?: ReactNode
}

export function Problem({ title, isInPanel, message, notes, children, extra }: ProblemProps) {
  return (
    <section aria-label="Problem">
      <div role="alert" className="flex gap-3">
        <ProblemSign />
        <div className="min-w-0 flex-1 space-y-2">
          {isInPanel ? (
            <p className="sr-only">{title}</p>
          ) : (
            <h2 className="max-w-[28ch] text-xl leading-tight font-bold">{title}</h2>
          )}
          {message.split('\n').map((line) => (
            <p key={line} className="max-w-[62ch]">
              {line}
            </p>
          ))}
          {notes}
        </div>
      </div>
      {children && <div className="mt-4 flex flex-wrap gap-2">{children}</div>}
      {extra}
    </section>
  )
}
