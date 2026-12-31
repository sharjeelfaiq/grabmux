import { useEffect, useState } from 'react'
import { AppState, Linking } from 'react-native'
import button from '../../../modules/grabmux-button'
import { Button } from '../../ui/button'
import { Wrap } from '../../ui/layout'
import { SettingLine } from '../../ui/rows/line'
import { Text } from '../../ui/text'

/** Android turns it on and off, so it is looked up each time somebody comes back from its settings. */
function useIsOn(): boolean {
  const [isOn, setIsOn] = useState(() => button.isOn())
  useEffect(() => {
    const change = AppState.addEventListener('change', () => setIsOn(button.isOn()))
    return () => change.remove()
  }, [])
  return isOn
}

/** The button over other apps (GM-577). docs/android/button.md says how to take it out again. */
export function ButtonLine() {
  const isOn = useIsOn()
  return (
    <SettingLine name="Button over other apps" value={isOn ? 'On' : 'Off'}>
      <Text>
        This copy only tests whether your phone installs Grabmux with this access. The button itself
        is not in it yet.
      </Text>
      <Text>
        The access is called accessibility. An app that has it can read what is on the screen, also
        messages and passwords, and can press buttons. Grabmux reads and presses nothing in this
        copy.
      </Text>
      <Text>Some bank apps do not open while it is on. You can turn it off at any time.</Text>
      <Wrap>
        <Button variant="default" onPress={() => void button.openAccess()}>
          Open Android&apos;s settings
        </Button>
        <Button variant="plain" onPress={() => void Linking.openSettings()}>
          Android says &quot;restricted&quot;
        </Button>
      </Wrap>
    </SettingLine>
  )
}
