import { useState, type ReactNode } from 'react'
import { failureMessage, FAILURES, type Failure } from '@shared/failures'
import { FeedbackButton } from '@/components/feedback-button'
import { OutageNote } from '@/components/outage'
import { Problem } from '@/components/problem'
import { SignInDialog } from '@/components/sign-in-dialog'
import { ChangeFolderButton, SaveFolderPath } from '@/components/save-folder'
import { Button } from '@/components/ui/button'

interface FailureMessageProps {
  failure: Failure
  onTryAgain: () => void
  onReadAgain: () => void
  onAnotherLink: () => void
  onUpdate: () => void
  /** Something else that went wrong while dealing with the failure. */
  problem?: string
  /** Present when both streams were kept. */
  onMergeAgain?: () => void
  onDeleteFiles?: () => void
}

/** Why one video failed, with the usual next step for it. */
export function FailureMessage(props: FailureMessageProps) {
  const { failure, problem, onDeleteFiles } = props
  const steps = {
    'try-again': { label: 'Try again', run: props.onTryAgain },
    continue: { label: 'Continue download', run: props.onTryAgain },
    'merge-again': props.onMergeAgain
      ? { label: 'Merge again', run: props.onMergeAgain }
      : { label: 'Try again', run: props.onTryAgain },
    'read-again': { label: 'Read the video again', run: props.onReadAgain },
    'another-link': { label: 'Use another link', run: props.onAnotherLink },
    none: undefined,
  }
  const updates = {
    available: { label: 'Install update and try again', run: props.onUpdate },
    preview: { label: 'Install preview and try again', run: props.onUpdate },
  }
  const { kind, engineUpdate } = failure
  const step =
    kind === 'extraction' && (engineUpdate === 'available' || engineUpdate === 'preview')
      ? updates[engineUpdate]
      : steps[FAILURES[kind].next]
  return (
    <FailureReport
      failure={failure}
      message={failureMessage(failure)}
      note={problem}
      step={step}
      onSignedIn={props.onReadAgain}
    >
      {onDeleteFiles && <Button onClick={onDeleteFiles}>Delete the files</Button>}
    </FailureReport>
  )
}

interface FailureReportProps {
  failure: Failure
  message: string
  note?: string
  step?: { label: string; run: () => void }
  onSignedIn: () => void
  /** More buttons. */
  children?: ReactNode
}

/** One plain message, one next step, and the log. */
export function FailureReport(props: FailureReportProps) {
  const { failure, message, note, step, onSignedIn, children } = props
  const { title, next } = FAILURES[failure.kind]
  const [isSigningIn, setIsSigningIn] = useState(false)
  return (
    <Problem
      title={title}
      message={message}
      extra={failure.log && <LogButtons key={failure.log} log={failure.log} />}
    >
      <OutageNote kind={failure.kind} />
      {note && (
        <div className="w-full pb-3">
          <p className="max-w-[62ch]">{note}</p>
        </div>
      )}
      {next === 'continue' && (
        <div className="w-full min-w-0 pb-3">
          <p className="text-[13px] text-muted-foreground">Save to</p>
          <SaveFolderPath />
        </div>
      )}
      {step && (
        <Button variant="default" onClick={step.run}>
          {step.label}
        </Button>
      )}
      {next === 'continue' && <ChangeFolderButton />}
      {children}
      {failure.signIn && (
        <Button onClick={() => setIsSigningIn(true)}>
          {failure.signIn === 'none' ? 'Use a YouTube sign-in' : 'Replace the sign-in'}
        </Button>
      )}
      {isSigningIn && (
        <SignInDialog
          onClose={() => setIsSigningIn(false)}
          onAdded={() => {
            setIsSigningIn(false)
            onSignedIn()
          }}
        />
      )}
    </Problem>
  )
}

interface LogButtonsProps {
  log: string
  /** Tells the buttons of a list apart, for screen readers. */
  title?: string
}

export function LogButtons({ log, title }: LogButtonsProps) {
  const [note, setNote] = useState<string | null>(null)
  const use = async (action: 'open' | 'copy') => {
    const problem = await grabmux.showLog({ log, action })
    setNote(problem ?? (action === 'copy' ? 'The log was copied.' : null))
  }
  const labelOf = (name: string) => title && `${name}: ${title}`
  return (
    <>
      {!title && <p className="text-muted-foreground">For a problem report:</p>}
      <Button variant="link" aria-label={labelOf('Open log')} onClick={() => void use('open')}>
        Open log
      </Button>
      <Button variant="link" aria-label={labelOf('Copy log')} onClick={() => void use('copy')}>
        Copy log
      </Button>
      {!title && <FeedbackButton variant="link" />}
      {note && (
        <p role="status" className="w-full text-muted-foreground">
          {note}
        </p>
      )}
      {!title && (
        <p className="w-full max-w-[62ch] text-sm text-muted-foreground">
          The form needs a free GitHub account, and your answers are public. Read the log before you
          share it. It names the video.
        </p>
      )}
    </>
  )
}
