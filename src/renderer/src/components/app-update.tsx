import type { AppUpdateStatus } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { Button } from '@/components/ui/button'
import { dateText } from '@/lib/date-text'
import { useAppUpdateStore } from '@/store/app-update-store'

/** Tells on the download page that a newer Grabmux exists. Silent in every other case. */
export function AppUpdateNotice() {
  const { status, isPutOff, putOff } = useAppUpdateStore()
  if (!status?.update || isPutOff) return null
  return (
    <section
      aria-label="New version"
      className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-border pb-4 md:mb-6 md:pb-6"
    >
      <p role="status" className="min-w-0 flex-1 basis-60">
        {status.problem ?? stateOf(status)}
      </p>
      <div className="flex flex-wrap gap-2">
        <NextStep status={status} />
        <Button onClick={putOff}>Not now</Button>
      </div>
    </section>
  )
}

/** The same in Settings, where the user can also check for a new version. */
export function AppVersion() {
  const { status, isChecking, check } = useAppUpdateStore()
  if (!status) return null
  const { installed, update, problem, checkedAt } = status
  const checked = checkedAt
    ? `${update ? '' : 'Up to date. '}Last checked ${dateText(checkedAt)}.`
    : 'Not checked for a new version yet.'
  return (
    <>
      <p>Version {installed}</p>
      {update && <p>{stateOf(status)}</p>}
      <p role="status" className="text-muted-foreground">
        {isChecking ? 'Checking for a new version' : (problem ?? checked)}
      </p>
      <div className="flex flex-wrap gap-2 pt-2">
        {update ? (
          <NextStep status={status} />
        ) : (
          <Button disabled={isChecking} onClick={() => void check()}>
            Check for a new version
          </Button>
        )}
      </div>
    </>
  )
}

function NextStep({ status: { isReady, progress } }: { status: AppUpdateStatus }) {
  const { download, install } = useAppUpdateStore()
  if (isReady) {
    return (
      <Button variant="default" onClick={() => void install()}>
        Restart and install
      </Button>
    )
  }
  return (
    <Button variant="default" disabled={progress !== null} onClick={() => void download()}>
      Download new version
    </Button>
  )
}

function stateOf({ update, isReady, progress }: AppUpdateStatus): string {
  if (isReady) return `${APP_NAME} ${update} is ready to install.`
  if (progress !== null) return `Downloading ${APP_NAME} ${update}: ${progress}%`
  return `${APP_NAME} ${update} is available.`
}
