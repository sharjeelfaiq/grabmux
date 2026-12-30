import type { Settings } from '@shared/api'
import { useAppStore } from '@shared/ui/app/app-store'

let last: Promise<void> = Promise.resolve()

/**
 * Changes something that has several parts, like a list of languages. A second change waits for the
 * first one and begins with its result. Otherwise two quick choices would leave only the last one.
 */
export function changeInTurn(change: (now: Settings) => Promise<void>): Promise<void> {
  const run = last.then(() => {
    const { settings } = useAppStore.getState()
    return settings ? change(settings) : undefined
  })
  last = run.catch(() => undefined)
  return run
}
