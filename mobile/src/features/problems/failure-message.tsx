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
import { Notice, Stack, Wrap } from '../../ui/layout'
import { MenuButton } from '../../ui/above/more-menu'
import { RowBox, RowButton, Rows, RowWords } from '../../ui/rows/group'
import { LineButton } from '../../ui/rows/line-button'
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
      <Notice>
        <Heading size="large" accessibilityLiveRegion="assertive">
          {title}
        </Heading>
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
      </Notice>
      <Wrap>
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
      <Rows>
        <WhatItMeans kind={failure.kind} />
        {failure.log && <LogButtons key={failure.log} log={failure.log} />}
      </Rows>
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
      <LineButton name={WHAT_IT_MEANS} label={WHAT_IT_MEANS_LABEL} onPress={() => void explain()} />
      {problem && (
        <RowBox>
          <Alert>{problem}</Alert>
        </RowBox>
      )}
    </>
  )
}

/** What can be done with a log, in a menu or among other rows. */
export function LogEntries({ log, title }: LogButtonsProps) {
  const [note, setNote] = useState<string | null>(null)
  const entry = (name: string, action: 'open' | 'copy') => (
    <MenuButton
      staysOpen
      accessibilityLabel={title ? `${name}: ${title}` : undefined}
      onPress={() => void showLog({ log, action }).then(setNote)}
    >
      {name}
    </MenuButton>
  )
  return (
    <>
      {entry('Open log', 'open')}
      {entry('Copy log', 'copy')}
      {note && (
        <RowBox>
          <Status tone="muted">{note}</Status>
        </RowBox>
      )}
    </>
  )
}

/** One row, and what it opens as the next ones. */
export function LogButtons({ log }: Pick<LogButtonsProps, 'log'>) {
  const [isOpen, setIsOpen] = useUnfolded()
  return (
    <>
      <RowButton
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setIsOpen(!isOpen)}
      >
        <RowWords name={LOG_AND_REPORT} />
      </RowButton>
      {isOpen && (
        <>
          <LogEntries log={log} />
          <FeedbackButton variant="row" />
          <RowBox>
            <Text size="small" tone="muted">
              {reportWords.besideLog}
            </Text>
          </RowBox>
        </>
      )}
    </>
  )
}
