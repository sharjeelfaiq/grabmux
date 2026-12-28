import { useId, useState, type ReactNode } from 'react'
import type { QueueState } from '@shared/api'
import type { Failure } from '@shared/facts/problems/failures'
import {
  botCheckHelp,
  OTHER_THINGS,
  reminderNotices,
  useReminderProblem,
  type NextStep,
} from '@shared/ui/sign-in/bot-check'
import { Button } from '@/components/ui/button'
import { NOTICE } from '@/components/ui/notice'

interface BotCheckHelpProps {
  failure: Failure
  /** For someone who does not want to wait. */
  again?: NextStep | undefined
  /** The button for a sign-in. */
  children: ReactNode
}

/** What can be tried now, and less likely things for someone who opens them. */
export function BotCheckHelp({ failure, again, children }: BotCheckHelpProps) {
  const [isOpen, setIsOpen] = useState(false)
  const id = useId()
  const problem = useReminderProblem()
  const { now, others } = botCheckHelp(failure)
  return (
    <div className="w-full space-y-3">
      {problem && <p className="text-destructive">{problem}</p>}
      <p className="mt-2 max-w-[62ch]">{now}</p>
      <div className="flex flex-wrap gap-2">
        {again && <Button onClick={again.run}>{again.label}</Button>}
        <Button
          variant="link"
          aria-expanded={isOpen}
          aria-controls={id}
          onClick={() => setIsOpen(!isOpen)}
        >
          {OTHER_THINGS}
        </Button>
      </div>
      <div id={id}>
        {isOpen && (
          <div className="unfolds space-y-2">
            {others.map((text) => (
              <p key={text} className="max-w-[62ch]">
                {text}
              </p>
            ))}
            {children}
          </div>
        )}
      </div>
    </div>
  )
}

/** When Grabmux tells about videos that wait after a bot check, and that it is time. */
export function ReminderNotices({ queue, start }: { queue: QueueState; start: () => void }) {
  const problem = useReminderProblem()
  return (
    <>
      {reminderNotices(queue, start).map(({ site, title, note, steps, end, isDue }) => (
        <section key={site} aria-label={title} className={NOTICE}>
          <div role="status" className="min-w-0 flex-1 basis-60">
            <p className="font-semibold">{title}</p>
            <p className="max-w-[62ch]">{note}</p>
            {problem && <p className="text-destructive">{problem}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {steps.map(({ label, run }, index) => (
              <Button
                key={label}
                variant={isDue && index === 0 ? 'default' : undefined}
                onClick={run}
              >
                {label}
              </Button>
            ))}
            <Button onClick={end.run}>{end.label}</Button>
          </div>
        </section>
      ))}
    </>
  )
}
