import type { AppUpdateStatus } from '@shared/api'
import { WithAction } from '@/components/rows'
import { Button } from '@/components/ui/button'
import { NOTICE } from '@/lib/notice'
import { lastCheckText, updateText, useAppUpdateStore } from '@shared/ui/app-update-store'

/** Tells on the download page that a newer Grabmux exists. Silent in every other case. */
export function AppUpdateNotice() {
  const { status, isPutOff, putOff } = useAppUpdateStore()
  if (!status?.update || isPutOff) return null
  return (
    <section aria-label="New version" className={NOTICE}>
      <p role="status" className="min-w-0 flex-1 basis-60">
        {status.problem ?? updateText(status)}
      </p>
      <div className="flex flex-wrap gap-2">
        <NextStep status={status} isQuiet />
        <Button onClick={putOff}>Not now</Button>
      </div>
    </section>
  )
}

/** The same in Settings, where the user can also check for a new version. */
export function AppVersion() {
  const { status, isChecking, check } = useAppUpdateStore()
  if (!status) return null
  const { installed, update, problem } = status
  return (
    <WithAction
      action={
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
      <p role="status" className="text-muted-foreground">
        {isChecking ? 'Checking for a new version' : (problem ?? lastCheckText(status))}
      </p>
    </WithAction>
  )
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
