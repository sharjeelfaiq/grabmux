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
import { useState, type ReactNode } from 'react'
import { View } from 'react-native'
import { Button } from '../ui/button'
import { useColours } from '../ui/colours'
import { Stack, Wrap } from '../ui/layout'
import { Heading, Status, Text } from '../ui/text'
import { BotCheckHelp } from './bot-check'
import { FeedbackButton } from './feedback-button'
import { OutageNote } from './outage'
import { PasswordForm } from './password-form'
import { ChangeFolderButton, SaveFolderPath } from './save-folder'
import { SignInDialog } from './sign-in-dialog'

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
      {onDeleteFiles && <Button onPress={onDeleteFiles}>Delete the files</Button>}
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
  const colours = useColours()
  const { title, next } = explain(failure.kind, failure.site)
  const site = failure.site ?? 'youtube'
  const [isSigningIn, setIsSigningIn] = useState(false)
  const isBotCheck = failure.kind === 'bot-check'
  const signIn = failure.signIn && hasSignIn(site) && (
    <Button onPress={() => setIsSigningIn(true)}>
      {failure.signIn === 'none' ? `Use ${signInOf(site)}` : 'Replace the sign-in'}
    </Button>
  )
  return (
    <Stack>
      <Heading accessibilityLiveRegion="assertive">{title}</Heading>
      {message.split('\n').map((line) => (
        <Text key={line}>{line}</Text>
      ))}
      <OutageNote kind={failure.kind} />
      {note && <Text>{note}</Text>}
      {next === 'continue' && (
        <View>
          <Text size="small" tone="muted">
            Goes to
          </Text>
          <SaveFolderPath />
        </View>
      )}
      <Wrap style={{ marginTop: 6 }}>
        {step && (
          <Button variant="default" onPress={step.run}>
            {step.label}
          </Button>
        )}
        {next === 'continue' && <ChangeFolderButton />}
        {children}
        {!isBotCheck && signIn}
      </Wrap>
      {isBotCheck && (
        <BotCheckHelp failure={failure} again={again}>
          {signIn}
        </BotCheckHelp>
      )}
      {failure.log && (
        <View
          style={{
            marginTop: 8,
            paddingTop: 8,
            borderTopWidth: 1,
            borderTopColor: colours.border,
          }}
        >
          <LogButtons key={failure.log} log={failure.log} />
        </View>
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
    </Stack>
  )
}

export function LogButtons({ log, title }: LogButtonsProps) {
  const [note, setNote] = useState<string | null>(null)
  const use = async (action: 'open' | 'copy') => setNote(await showLog({ log, action }))
  return (
    <>
      {!title && <Text tone="muted">For a problem report:</Text>}
      {title ? (
        <>
          <Button
            variant="row"
            accessibilityLabel={`Open log: ${title}`}
            onPress={() => void use('open')}
          >
            Open log
          </Button>
          <Button
            variant="row"
            accessibilityLabel={`Copy log: ${title}`}
            onPress={() => void use('copy')}
          >
            Copy log
          </Button>
        </>
      ) : (
        <Wrap gap={0} style={{ marginLeft: -8 }}>
          <Button variant="link" onPress={() => void use('open')}>
            Open log
          </Button>
          <Button variant="link" onPress={() => void use('copy')}>
            Copy log
          </Button>
          <FeedbackButton variant="link" />
        </Wrap>
      )}
      {note && <Status tone="muted">{note}</Status>}
      {!title && (
        <Text size="small" tone="muted">
          {reportWords.besideLog}
        </Text>
      )}
    </>
  )
}
