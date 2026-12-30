import type { QueueState } from '@shared/api'
import type { Failure } from '@shared/facts/problems/failures'
import {
  botCheckHelp,
  OTHER_THINGS,
  reminderNotices,
  useReminderProblem,
  type NextStep,
} from '@shared/ui/sign-in/bot-check'
import { type ReactNode } from 'react'
import { Button } from '../../ui/button'
import { Notice, Stack, Wrap } from '../../ui/layout'
import { Alert, Status, Text } from '../../ui/text'
import { useUnfolded } from '../../ui/unfolded'

interface BotCheckHelpProps {
  failure: Failure
  /** For someone who does not want to wait. */
  again?: NextStep | undefined
  /** The button for a sign-in. */
  children: ReactNode
}

/** What can be tried now, and less likely things for someone who opens them. */
export function BotCheckHelp({ failure, again, children }: BotCheckHelpProps) {
  const [isOpen, setIsOpen] = useUnfolded()
  const problem = useReminderProblem()
  const { now, others } = botCheckHelp(failure)
  return (
    <Stack>
      {problem && <Alert>{problem}</Alert>}
      <Text>{now}</Text>
      <Wrap>
        {again && <Button onPress={again.run}>{again.label}</Button>}
        <Button
          variant="link"
          accessibilityState={{ expanded: isOpen }}
          onPress={() => setIsOpen(!isOpen)}
        >
          {OTHER_THINGS}
        </Button>
      </Wrap>
      {isOpen && others.map((text) => <Text key={text}>{text}</Text>)}
      {isOpen && children && <Wrap>{children}</Wrap>}
    </Stack>
  )
}

/** When Grabmux tells about videos that wait after a bot check, and that it is time. */
export function ReminderNotices({ queue, start }: { queue: QueueState; start: () => void }) {
  const problem = useReminderProblem()
  return (
    <>
      {reminderNotices(queue, start).map(({ site, title, note, steps, end, isDue }) => (
        <Notice key={site}>
          <Status isBold>{title}</Status>
          <Text>{note}</Text>
          {problem && <Alert>{problem}</Alert>}
          <Wrap>
            {steps.map(({ label, run }, index) => (
              <Button
                key={label}
                variant={isDue && index === 0 ? 'default' : undefined}
                onPress={run}
              >
                {label}
              </Button>
            ))}
            <Button onPress={end.run}>{end.label}</Button>
          </Wrap>
        </Notice>
      ))}
    </>
  )
}
