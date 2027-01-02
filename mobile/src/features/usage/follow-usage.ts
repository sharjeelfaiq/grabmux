import { opens } from '@shared/facts/usage/steps'
import { followSteps } from '@shared/ui/usage/follow-steps'
import { noteUse } from '@shared/ui/usage/usage-store'
import { AppState } from 'react-native'
import { useStatusStore } from '../statuses/status-store'

/** Android can start Grabmux behind other apps, for the queue. Nobody has opened it then. */
export function followUsage(): () => void {
  let end: (() => void) | undefined
  const begin = () => {
    if (end || AppState.currentState !== 'active') return
    const endSteps = followSteps()
    // Only that the page was opened, and nothing of what is on it.
    const endStatuses = useStatusStore.subscribe(({ isOpen }, before) => {
      if (isOpen && !before.isOpen) noteUse(opens('statuses'))
    })
    end = () => {
      endSteps()
      endStatuses()
    }
  }
  begin()
  const front = AppState.addEventListener('change', begin)
  return () => {
    front.remove()
    end?.()
  }
}
