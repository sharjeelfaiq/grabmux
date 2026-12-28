import { useState, type ReactNode } from 'react'
import { asksForPassword, failureMessage } from '@shared/facts/problems/failures'
import {
  LOG_AND_REPORT,
  reportParts,
  showLog,
  useNextStep,
  type FailureMessageProps,
  type FailureReportProps,
  type LogButtonsProps,
} from '@shared/ui/problems/failure-step'
import { reportWords } from '@shared/facts/problems/reports'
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

/** One plain message, one next step, and the log. */
export function FailureReport(props: FailureReportProps & { children?: ReactNode }) {
  const { failure, message, note, step, again, onSignedIn, children } = props
  const { title, asksForFolder, isBotCheck, signIn: offer } = reportParts(failure)
  const [isSigningIn, setIsSigningIn] = useState(false)
  const signIn = offer && <Button onClick={() => setIsSigningIn(true)}>{offer.label}</Button>
  return (
    <Problem
      title={title}
      message={message}
      extra={failure.log && <LogAndReport key={failure.log} log={failure.log} />}
    >
      <OutageNote kind={failure.kind} />
      {note && (
        <div className="w-full pb-3">
          <p className="max-w-[62ch]">{note}</p>
        </div>
      )}
      {asksForFolder && (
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
      {asksForFolder && <ChangeFolderButton />}
      {children}
      {isBotCheck ? (
        <BotCheckHelp failure={failure} again={again}>
          {signIn}
        </BotCheckHelp>
      ) : (
        signIn
      )}
      {isSigningIn && offer && (
        <SignInDialog
          site={offer.site}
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

/** Behind one word, because the message above it is enough for most people. */
function LogAndReport({ log }: { log: string }) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <div className="mt-2 -ml-2">
      <Button variant="plain" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
        {LOG_AND_REPORT}
      </Button>
      {isOpen && (
        <div className="unfolds">
          <LogButtons log={log} />
        </div>
      )}
    </div>
  )
}

/** With the title of a video they are two more entries of its menu. */
export function LogButtons({ log, title }: LogButtonsProps) {
  const [note, setNote] = useState<string | null>(null)
  const use = async (action: 'open' | 'copy') => setNote(await showLog({ log, action }))
  const button = (name: string, action: 'open' | 'copy') => (
    <Button
      variant="plain"
      className="text-left"
      aria-label={title && `${name}: ${title}`}
      onClick={() => void use(action)}
    >
      {name}
    </Button>
  )
  return (
    <>
      <div className={title ? 'grid' : 'flex flex-wrap'}>
        {button('Open log', 'open')}
        {button('Copy log', 'copy')}
        {!title && <FeedbackButton variant="plain" />}
      </div>
      {note && (
        <p role="status" className="px-2 text-sm text-muted-foreground">
          {note}
        </p>
      )}
      {!title && (
        <p className="mt-1 max-w-[62ch] px-2 text-sm text-muted-foreground">
          {reportWords.besideLog}
        </p>
      )}
    </>
  )
}
