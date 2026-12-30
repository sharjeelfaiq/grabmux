import type { AppUpdateStatus } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { Row } from '@/ui/rows/line'
import { Notice } from '@/ui/notice'
import { Button } from '@/ui/button'
import { lastCheckText, updateText, useAppUpdateStore } from '@shared/ui/app/app-update-store'

/** Tells on the download page that a newer Grabmux exists. Silent in every other case. */
export function AppUpdateNotice() {
  const { status, isPutOff, putOff } = useAppUpdateStore()
  if (!status?.update || isPutOff) return null
  return (
    <Notice
      label="New version"
      isProblem={Boolean(status.problem)}
      buttons={
        <>
          <NextStep status={status} isQuiet />
          <Button onClick={putOff}>Not now</Button>
        </>
      }
    >
      <p role="status">{status.problem ?? updateText(status)}</p>
    </Notice>
  )
}

/** The same in Settings, where the user can also check for a new version. */
export function AppVersion() {
  const { status, isChecking, check } = useAppUpdateStore()
  if (!status) return null
  const { installed, update, problem } = status
  return (
    <Row
      name={APP_NAME}
      control={
        update ? (
          <NextStep status={status} />
        ) : (
          <Button disabled={isChecking} onClick={() => void check()}>
            Check for a new version
          </Button>
        )
      }
    >
      <p>Version {installed}</p>
      {update && <p>{updateText(status)}</p>}
      <p role="status" className="text-sm text-muted-foreground">
        {isChecking ? 'Checking for a new version' : (problem ?? lastCheckText(status))}
      </p>
    </Row>
  )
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
      <Button variant={variant} onClick={() => void install()}>
        Restart and install
      </Button>
    )
  }
  return (
    <Button variant={variant} disabled={progress !== null} onClick={() => void download()}>
      Download new version
    </Button>
  )
}
