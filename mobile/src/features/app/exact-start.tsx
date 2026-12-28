import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import engine from '../../../modules/grabmux-engine'
import { Button } from '../../ui/button'
import { Wrap } from '../../ui/layout'
import { Text } from '../../ui/text'

/** Whether Android lets Grabmux start at a time. The user may change it in another app. */
export function useExactStart(): boolean {
  const [isAllowed, setIsAllowed] = useState(true)
  useEffect(() => {
    const look = () => void engine.canStartOnTime().then(setIsAllowed, () => undefined)
    look()
    const change = AppState.addEventListener('change', (state) => state === 'active' && look())
    return () => change.remove()
  }, [])
  return isAllowed
}

export const NOT_EXACT =
  'Android has not allowed Grabmux to start by itself. Without that, a notification reminds you at about this time.'

export const AllowButton = () => (
  <Button variant="default" onPress={() => void engine.askToStartOnTime()}>
    Allow in Android
  </Button>
)

/** Shown only while Android does not allow it. */
export function AllowExactStart() {
  if (useExactStart()) return null
  return (
    <>
      <Text>{NOT_EXACT}</Text>
      <Wrap>
        <AllowButton />
      </Wrap>
    </>
  )
}
