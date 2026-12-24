import type { PowerSaveBlocker } from 'electron'

/**
 * Asks Windows not to go to sleep by itself while there is work. The screen may still turn
 * off, and the user can still send the PC to sleep. Saying the same twice changes nothing.
 */
export function createKeepAwake(
  blocker: Pick<PowerSaveBlocker, 'start' | 'stop'>,
): (hasWork: boolean) => void {
  let request: number | undefined
  return (hasWork) => {
    if (hasWork) {
      request ??= blocker.start('prevent-app-suspension')
    } else if (request !== undefined) {
      blocker.stop(request)
      request = undefined
    }
  }
}
