import { useState } from 'react'
import { failureMessage, FAILURES, type Failure } from '@shared/failures'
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

/** One plain message, one next step, and the log. */
export function FailureMessage(props: FailureMessageProps) {
  const { kind, log } = props.failure
  const { title, next } = FAILURES[kind]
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
  const [isSigningIn, setIsSigningIn] = useState(false)
  const step =
    kind === 'extraction' && props.failure.engineUpdate === 'available'
      ? { label: 'Install update and try again', run: props.onUpdate }
      : steps[next]
  return (
    <Problem title={title} message={failureMessage(props.failure)}>
      {props.problem && <p className="w-full pb-3">{props.problem}</p>}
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
      {props.onDeleteFiles && <Button onClick={props.onDeleteFiles}>Delete the files</Button>}
      {props.failure.signIn && (
        <Button onClick={() => setIsSigningIn(true)}>
          {props.failure.signIn === 'none' ? 'Use a YouTube sign-in' : 'Replace the sign-in'}
        </Button>
      )}
      {isSigningIn && (
        <SignInDialog
          onClose={() => setIsSigningIn(false)}
          onAdded={() => {
            setIsSigningIn(false)
            props.onReadAgain()
          }}
        />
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
