import type { AppUpdateStatus } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { useAppUpdateStore } from '@shared/ui/app-update-store'
import { dateInSentence } from '@shared/ui/date-text'
import { useSyncExternalStore } from 'react'
import { installProblem } from '../store/install-problem'
import { Button } from '../ui/button'
import { Status, Text } from '../ui/text'
import { Notice } from './notice'
import { WithAction } from './rows'

/** Tells on the download page that a newer Grabmux exists. Silent in every other case. */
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
      <Status>{status.problem ?? stateOf(status)}</Status>
      <InstallProblem />
    </Notice>
  )
}

/** The same in Settings, where the user can also check for a new version. */
export function AppVersion() {
  const { status, isChecking, check } = useAppUpdateStore()
  if (!status) return null
  const { installed, update, problem, checkedAt } = status
  const checked = checkedAt
    ? `${update ? '' : 'Up to date. '}Last checked ${dateInSentence(checkedAt)}.`
    : 'Not checked for a new version yet.'
  return (
    <WithAction
      action={
        update ? (
          <NextStep status={status} />
        ) : (
          <Button disabled={isChecking} onPress={() => void check()}>
            Check for a new version
          </Button>
        )
      }
    >
      <Text>Version {installed}</Text>
      {update && <Text>{stateOf(status)}</Text>}
      <Status tone="muted">
        {isChecking ? 'Checking for a new version' : (problem ?? checked)}
      </Status>
      <InstallProblem />
    </WithAction>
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
  const variant = isQuiet ? 'outline' : 'default'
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

function stateOf({ update, isReady, progress }: AppUpdateStatus): string {
  if (isReady) return `${APP_NAME} ${update} is ready. Android asks you before it installs it.`
  if (progress !== null) return `Downloading ${APP_NAME} ${update}: ${progress}%`
  return `${APP_NAME} ${update} is available.`
}
