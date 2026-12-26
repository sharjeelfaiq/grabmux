import { useState, type ReactNode } from 'react'
import { asksForPassword, failureMessage, explain, type Failure } from '@shared/failures'
import {
  showLog,
  useNextStep,
  type FailureMessageProps,
  type LogButtonsProps,
  type NextStep,
} from '@shared/ui/failure-step'
import { reportWords } from '@shared/reports'
import { hasSignIn } from '@shared/sites'
import { signInOf } from '@shared/ui/sign-in'
import { BotCheckHelp } from '@/components/bot-check'
import { FeedbackButton } from '@/components/feedback-button'
import { OutageNote } from '@/components/outage'
import { PasswordForm } from '@/components/password-form'
import { Problem } from '@/components/problem'
import { SignInDialog } from '@/components/sign-in-dialog'
import { ChangeFolderButton, SaveFolderPath } from '@/components/save-folder'
import { Button } from '@/components/ui/button'

/** Why one video failed, with the usual next step for it. */
export function FailureMessage(props: FailureMessageProps) {
  const { failure, onDeleteFiles, onReadAgain, onPassword } = props
  return (
    <FailureReport
      failure={failure}
      message={failureMessage(failure)}
      {...useNextStep(props)}
      onSignedIn={onReadAgain}
    >
      {onPassword && asksForPassword(failure.kind) && <PasswordForm onSend={onPassword} />}
      {onDeleteFiles && <Button onClick={onDeleteFiles}>Delete the files</Button>}
    </FailureReport>
  )
}

interface FailureReportProps {
  failure: Failure
  message: string
  note?: string
  step?: NextStep
  /** Beside a main step that waits. */
  again?: NextStep
  onSignedIn: () => void
  /** More buttons. */
  children?: ReactNode
}

/** One plain message, one next step, and the log. */
export function FailureReport(props: FailureReportProps) {
  const { failure, message, note, step, again, onSignedIn, children } = props
  const { title, next } = explain(failure.kind, failure.site)
  const site = failure.site ?? 'youtube'
  const [isSigningIn, setIsSigningIn] = useState(false)
  const isBotCheck = failure.kind === 'bot-check'
  const signIn = failure.signIn && hasSignIn(site) && (
    <Button onClick={() => setIsSigningIn(true)}>
      {failure.signIn === 'none' ? `Use ${signInOf(site)}` : 'Replace the sign-in'}
    </Button>
  )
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
      {isBotCheck ? (
        <BotCheckHelp failure={failure} again={again}>
          {signIn}
        </BotCheckHelp>
      ) : (
        signIn
      )}
      {isSigningIn && hasSignIn(site) && (
        <SignInDialog
          site={site}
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

export function LogButtons({ log, title }: LogButtonsProps) {
  const [note, setNote] = useState<string | null>(null)
  const use = async (action: 'open' | 'copy') => setNote(await showLog({ log, action }))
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
        <p className="w-full max-w-[62ch] text-sm text-muted-foreground">{reportWords.besideLog}</p>
      )}
    </>
  )
}
