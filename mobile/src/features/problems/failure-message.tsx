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
import { useState, type ReactNode } from 'react'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Stack, Wrap } from '../../ui/layout'
import { Alert, Heading, Status, Text } from '../../ui/text'
import { useUnfolded } from '../../ui/unfolded'
import { BotCheckHelp } from '../sign-in/bot-check'
import { FeedbackButton } from './feedback-button'
import { OutageNote } from './outage'
import { PasswordForm } from '../sign-in/password-form'
import { ChangeFolderButton, SaveFolderPath } from '../files/save-folder'
import { SignInDialog } from '../sign-in/sign-in-dialog'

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

/** One plain message, one next step, and the log. */
export function FailureReport(props: FailureReportProps & { children?: ReactNode }) {
  const { failure, message, note, step, again, onSignedIn, children } = props
  const { title, asksForFolder, isBotCheck, signIn: offer } = reportParts(failure)
  const [isSigningIn, setIsSigningIn] = useState(false)
  const signIn = offer && <Button onPress={() => setIsSigningIn(true)}>{offer.label}</Button>
  return (
    <Stack>
      <Heading accessibilityLiveRegion="assertive">{title}</Heading>
      {message.split('\n').map((line) => (
        <Text key={line}>{line}</Text>
      ))}
      <OutageNote kind={failure.kind} />
      {note && <Text>{note}</Text>}
      {asksForFolder && (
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
        {asksForFolder && <ChangeFolderButton />}
        {children}
        {!isBotCheck && signIn}
      </Wrap>
      {isBotCheck && (
        <BotCheckHelp failure={failure} again={again}>
          {signIn}
        </BotCheckHelp>
      )}
      <WhatItMeans kind={failure.kind} />
      {failure.log && <LogButtons key={failure.log} log={failure.log} />}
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
    </Stack>
  )
}

/** The page of the website about this message. */
function WhatItMeans({ kind }: Pick<Failure, 'kind'>) {
  const [problem, setProblem] = useState<string | null>(null)
  const explain = async () => setProblem(await grabmux.openWebsite({ page: 'help', problem: kind }))
  return (
    <>
      <Button
        variant="plain"
        style={{ alignSelf: 'flex-start', marginLeft: -8 }}
        accessibilityLabel={WHAT_IT_MEANS_LABEL}
        onPress={() => void explain()}
      >
        {WHAT_IT_MEANS}
      </Button>
      {problem && <Alert>{problem}</Alert>}
    </>
  )
}

export function LogButtons({ log, title }: LogButtonsProps) {
  const [note, setNote] = useState<string | null>(null)
  const [isOpen, setIsOpen] = useUnfolded()
  const use = async (action: 'open' | 'copy') => setNote(await showLog({ log, action }))
  const button = (name: string, action: 'open' | 'copy') => (
    <Button
      variant="row"
      accessibilityLabel={title ? `${name}: ${title}` : undefined}
      onPress={() => void use(action)}
    >
      {name}
    </Button>
  )
  return (
    <>
      {!title && (
        <Button
          variant="plain"
          style={{ alignSelf: 'flex-start', marginLeft: -8 }}
          accessibilityState={{ expanded: isOpen }}
          onPress={() => setIsOpen(!isOpen)}
        >
          {LOG_AND_REPORT}
        </Button>
      )}
      {(title || isOpen) && (
        <>
          <View style={title ? undefined : { marginLeft: -8 }}>
            {button('Open log', 'open')}
            {button('Copy log', 'copy')}
            {!title && <FeedbackButton variant="row" />}
          </View>
          {!title && (
            <Text size="small" tone="muted">
              {reportWords.besideLog}
            </Text>
          )}
        </>
      )}
      {note && <Status tone="muted">{note}</Status>}
    </>
  )
}
