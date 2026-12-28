import type { AppUpdateStatus } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { lastCheckText, updateText, useAppUpdateStore } from '@shared/ui/app/app-update-store'
import { useSyncExternalStore } from 'react'
import { View } from 'react-native'
import { installProblem } from './install-problem'
import { Button } from '../../ui/button'
import { Notice } from '../../ui/layout'
import { Status, Text } from '../../ui/text'
import { Row } from '../../ui/rows/row'

/** Tells above the videos that a newer Grabmux exists. Silent in every other case. */
export function AppUpdateNotice() {
  const { status, isPutOff, putOff } = useAppUpdateStore()
  if (!status?.update || isPutOff) return null
  return (
    <Notice
      action={
        <>
          <NextStep status={status} isQuiet />
          <Button onPress={putOff}>Not now</Button>
        </>
      }
    >
      <Status>{status.problem ?? updateText(status)}</Status>
      <InstallProblem />
    </Notice>
  )
}

/** The same in Settings, where the user can also check for a new version. */
export function AppVersion() {
  const { status, isChecking, check } = useAppUpdateStore()
  if (!status) return null
  const { installed, update, problem } = status
  return (
    <Row name={APP_NAME}>
      <View>
        <Text>Version {installed}</Text>
        {update && <Text>{updateText(status)}</Text>}
        <Status size="small" tone="muted">
          {isChecking ? 'Checking for a new version' : (problem ?? lastCheckText(status))}
        </Status>
      </View>
      <InstallProblem />
      {update ? (
        <NextStep status={status} />
      ) : (
        <Button disabled={isChecking} onPress={() => void check()}>
          Check for a new version
        </Button>
      )}
    </Row>
  )
}

/** Android's own answer, for example after the user declined. */
function InstallProblem() {
  const problem = useSyncExternalStore(installProblem.subscribe, installProblem.get)
  return problem && <Status tone="error">{problem}</Status>
}

interface NextStepProps {
  status: AppUpdateStatus
  /** On a page that already has a main button. */
  isQuiet?: boolean
}

function NextStep({ status: { isReady, progress }, isQuiet }: NextStepProps) {
  const variant = isQuiet ? 'quiet' : 'default'
  const { download, install } = useAppUpdateStore()
  if (isReady) {
    return (
      <Button
        variant={variant}
        onPress={() => {
          installProblem.clear()
          void install()
        }}
      >
        Install
      </Button>
    )
  }
  return (
    <Button variant={variant} disabled={progress !== null} onPress={() => void download()}>
      Download new version
    </Button>
  )
}
