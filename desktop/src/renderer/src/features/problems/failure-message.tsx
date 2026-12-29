import { useState, type ReactNode } from 'react'
import { asksForPassword, failureMessage, type Failure } from '@shared/facts/problems/failures'
import {
  LOG_AND_REPORT,
  WHAT_IT_MEANS,
  WHAT_IT_MEANS_LABEL,
  reportParts,
  showLog,
  useNextStep,
  type FailureMessageProps,
  type FailureReportProps,
  type LogButtonsProps,
} from '@shared/ui/problems/failure-step'
import { reportWords } from '@shared/facts/problems/reports'
import { BotCheckHelp } from '@/features/sign-in/bot-check'
import { FeedbackButton } from './feedback-button'
import { OutageNote } from './outage'
import { PasswordForm } from '@/features/sign-in/password-form'
import { Problem } from './problem'
import { SignInDialog } from '@/features/sign-in/sign-in-dialog'
import { ChangeFolderButton, SaveFolderPath } from '@/features/files/save-folder'
import { Button } from '@/ui/button'
import { Alert } from '@/ui/notice'

interface PlaceProps {
  /** Then the title of the panel says already what is wrong. */
  isInPanel?: boolean | undefined
}

interface ReportProps extends FailureReportProps, PlaceProps {
  children?: ReactNode
}

/** Why one video failed, with the usual next step for it. */
export function FailureMessage({ isInPanel, ...props }: FailureMessageProps & PlaceProps) {
  const { failure, onDeleteFiles, onReadAgain, onPassword } = props
  return (
    <FailureReport
      isInPanel={isInPanel}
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
export function FailureReport(props: ReportProps) {
  const { failure, message, note, step, again, onSignedIn, isInPanel, children } = props
  const { title, asksForFolder, isBotCheck, signIn: offer } = reportParts(failure)
  const [isSigningIn, setIsSigningIn] = useState(false)
  const signIn = offer && <Button onClick={() => setIsSigningIn(true)}>{offer.label}</Button>
  return (
    <Problem
      title={title}
      isInPanel={isInPanel}
      message={message}
      notes={
        <>
          <OutageNote kind={failure.kind} />
          {note && <p className="max-w-[62ch]">{note}</p>}
        </>
      }
      extra={<More key={failure.log} failure={failure} />}
    >
      {asksForFolder && (
        <div className="w-full min-w-0 pb-3">
          <p className="text-xs text-muted-foreground">Save to</p>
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

/** Behind one word each, because the message above them is enough for most people. */
function More({ failure: { kind, log } }: { failure: Failure }) {
  const [isOpen, setIsOpen] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const explain = async () => setProblem(await grabmux.openWebsite({ page: 'help', problem: kind }))
  return (
    <div className="mt-2 -ml-3">
      <Button variant="plain" aria-label={WHAT_IT_MEANS_LABEL} onClick={() => void explain()}>
        {WHAT_IT_MEANS}
      </Button>
      {log && (
        <Button variant="plain" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
          {LOG_AND_REPORT}
        </Button>
      )}
      {problem && <Alert className="px-2">{problem}</Alert>}
      {log && isOpen && (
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
      variant={title ? 'line' : 'plain'}
      role={title && 'menuitem'}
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
