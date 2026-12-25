import { failureMessage, FAILURES, type Failure } from '@shared/failures'
import { useState, type ReactNode } from 'react'
import { View } from 'react-native'
import { Button } from '../ui/button'
import { useColours } from '../ui/colours'
import { Stack, Wrap } from '../ui/layout'
import { Heading, Status, Text } from '../ui/text'
import { FeedbackButton } from './feedback-button'
import { OutageNote } from './outage'
import { ChangeFolderButton, SaveFolderPath } from './save-folder'
import { SignInDialog } from './sign-in-dialog'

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
      {onDeleteFiles && <Button onPress={onDeleteFiles}>Delete the files</Button>}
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
  const colours = useColours()
  const { title, next } = FAILURES[failure.kind]
  const [isSigningIn, setIsSigningIn] = useState(false)
  return (
    <Stack>
      <Heading accessibilityLiveRegion="assertive">{title}</Heading>
      <Text>{message}</Text>
      <OutageNote kind={failure.kind} />
      {note && <Text>{note}</Text>}
      {next === 'continue' && (
        <View>
          <Text size="small" tone="muted">
            Save to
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
        {failure.signIn && (
          <Button onPress={() => setIsSigningIn(true)}>
            {failure.signIn === 'none' ? 'Use a YouTube sign-in' : 'Replace the sign-in'}
          </Button>
        )}
      </Wrap>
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
      {isSigningIn && (
        <SignInDialog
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
      {!title && <Text tone="muted">For a problem report:</Text>}
      <Wrap gap={0} style={{ marginLeft: -8 }}>
        <Button
          variant="link"
          accessibilityLabel={labelOf('Open log')}
          onPress={() => void use('open')}
        >
          Open log
        </Button>
        <Button
          variant="link"
          accessibilityLabel={labelOf('Copy log')}
          onPress={() => void use('copy')}
        >
          Copy log
        </Button>
        {!title && <FeedbackButton variant="link" />}
      </Wrap>
      {note && <Status tone="muted">{note}</Status>}
      {!title && (
        <Text size="small" tone="muted">
          The form needs a free GitHub account, and your answers are public. Read the log before you
          share it. It names the video.
        </Text>
      )}
    </>
  )
}
