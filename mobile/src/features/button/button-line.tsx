import { FUNCTIONS } from '@shared/facts/app/functions'
import { useEffect, useState } from 'react'
import { AppState, Linking, Platform } from 'react-native'
import button from '../../../modules/grabmux-button'
import { Button } from '../../ui/button'
import { Choice } from '../../ui/choice'
import { Wrap } from '../../ui/layout'
import { Rows } from '../../ui/rows/group'
import { Note, SettingLine } from '../../ui/rows/line'
import { Text } from '../../ui/text'

/** Android asks for one more step for an app that did not come from a store. */
const hasRestricted = () => Number(Platform.Version) >= 33

const HOW =
  'A small Grabmux button stands over the apps that you pick. A tap on it finds the link of the open video and shows it here. Nothing is saved before you press Download.'
const ACCESS =
  'For this, Android gives Grabmux an access called accessibility. With it, an app can read everything on the screen, also messages and passwords, and press buttons. Grabmux looks only at the apps that you picked, only when you tap the button, and only to press Share and Copy link. It keeps and sends nothing of what it sees.'
const BANKS = 'Some bank apps do not open while it is on. You can turn it off here at any time.'
const RESTRICTED =
  'If Android calls it a restricted setting: open App info, press the three dots at the top, then "Allow restricted settings". Then try again.'

/** Only Android can turn it on, so it is looked up each time somebody comes back from its settings. */
function useAccess() {
  const [isOn, setIsOn] = useState(() => button.isOn())
  useEffect(() => {
    const change = AppState.addEventListener('change', () => setIsOn(button.isOn()))
    return () => change.remove()
  }, [])
  const turnOff = async () => {
    if (await button.turnOff()) setIsOn(false)
    else await button.openAccess()
  }
  return { isOn, turnOff }
}

function usePicked() {
  const [apps, setApps] = useState(() => button.apps())
  const turn = ({ id, isPicked }: (typeof apps)[number]) => {
    button.pick(id, !isPicked)
    setApps(button.apps())
  }
  return { apps, turn, isAnyPicked: apps.some(({ isPicked }) => isPicked) }
}

/** The button over other apps (GM-577). docs/android/button.md says how to take it out again. */
export function ButtonLine() {
  const { isOn, turnOff } = useAccess()
  const { apps, turn, isAnyPicked } = usePicked()
  const [hasTried, setHasTried] = useState(false)
  const turnOn = () => {
    setHasTried(true)
    void button.openAccess()
  }
  return (
    <SettingLine name={FUNCTIONS.overApps.name} value={isOn ? 'On' : 'Off'}>
      <Text>{HOW}</Text>
      {apps.length > 0 ? (
        <Rows accessibilityLabel="Apps with the button">
          {apps.map((app) => (
            <Choice
              key={app.id}
              isMany
              label={app.name}
              isChosen={app.isPicked}
              onChoose={() => turn(app)}
            >
              <Text>{app.name}</Text>
            </Choice>
          ))}
        </Rows>
      ) : (
        <Text>None of the apps that it works with is on this phone.</Text>
      )}
      {isOn ? (
        <Wrap>
          <Button onPress={() => void turnOff()}>Turn off</Button>
        </Wrap>
      ) : (
        <>
          <Note>{ACCESS}</Note>
          <Note>{BANKS}</Note>
          <Wrap>
            <Button variant="default" disabled={!isAnyPicked} onPress={turnOn}>
              Turn on in Android
            </Button>
          </Wrap>
          {hasTried && hasRestricted() && (
            <>
              <Text>{RESTRICTED}</Text>
              <Wrap>
                <Button onPress={() => void Linking.openSettings()}>Open App info</Button>
              </Wrap>
            </>
          )}
        </>
      )}
    </SettingLine>
  )
}
