import { useState } from 'react'
import { FAILURES, type Failure } from '@shared/failures'
import { Problem } from '@/components/problem'
import { Button } from '@/components/ui/button'

interface FailureMessageProps {
  failure: Failure
  onTryAgain: () => void
  onReadAgain: () => void
  onAnotherLink: () => void
}

/** One plain message, one next step, and the log. */
export function FailureMessage(props: FailureMessageProps) {
  const { kind, log } = props.failure
  const { title, message, next } = FAILURES[kind]
  const steps = {
    'try-again': { label: 'Try again', run: props.onTryAgain },
    'read-again': { label: 'Read the video again', run: props.onReadAgain },
    'another-link': { label: 'Use another link', run: props.onAnotherLink },
    none: undefined,
  }
  const step = steps[next]
  return (
    <Problem title={title} message={message}>
      {step && (
        <Button variant="default" onClick={step.run}>
          {step.label}
        </Button>
      )}
      {log && <LogButtons key={log} log={log} />}
    </Problem>
  )
}

function LogButtons({ log }: { log: string }) {
  const [note, setNote] = useState<string | null>(null)
  const use = async (action: 'open' | 'copy') => {
    const problem = await window.grabmux.showLog({ log, action })
    setNote(problem ?? (action === 'copy' ? 'The log was copied.' : null))
  }
  return (
    <>
      <Button onClick={() => void use('open')}>Open log</Button>
      <Button onClick={() => void use('copy')}>Copy log</Button>
      {note && (
        <p role="status" className="w-full text-muted-foreground">
          {note}
        </p>
      )}
    </>
  )
}
