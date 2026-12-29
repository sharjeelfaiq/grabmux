import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Icon } from './icon'

interface NoticeProps {
  /** For screen readers. */
  label: string
  /** Then it has a sign, because not everybody sees that something is red. */
  isProblem?: boolean
  buttons?: ReactNode
  children: ReactNode
}

/** One piece of news inside a page, with its buttons, which are lower here. */
export const Notice = ({ label, isProblem, buttons, children }: NoticeProps) => (
  <section
    aria-label={label}
    className="rounded-lg border border-transparent bg-muted px-4 py-3 in-[.bg-ground]:bg-row [&_button]:min-h-9"
  >
    <div className="on-row flex flex-wrap items-center gap-x-6 gap-y-3">
      <div className="flex min-w-0 flex-1 basis-60 gap-3">
        {isProblem && <ProblemSign />}
        <div className="min-w-0 flex-1">{children}</div>
      </div>
      {buttons && <div className="flex flex-wrap gap-2">{buttons}</div>}
    </div>
  </section>
)

export const ProblemSign = () => <Icon name="problem" className="size-5.5 text-destructive" />

/** One sentence about something that went wrong. */
export const Alert = ({ className, children, ...props }: ComponentProps<'p'>) => (
  <p role="alert" className={cn('flex gap-2 text-destructive', className)} {...props}>
    <Icon name="problem" className="size-5.5" />
    <span className="min-w-0 flex-1 wrap-anywhere">{children}</span>
  </p>
)
