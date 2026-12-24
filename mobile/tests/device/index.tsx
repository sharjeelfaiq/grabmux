import { useEffect, useState, type ComponentType } from 'react'
import { Linking, Text } from 'react-native'
import { loadApp } from '../../src/load-app'
import { runAll } from './harness'
import { useLocalVideo } from './local-video'
import './programs'
import './backend'

/** These addresses start tests instead of the usual app. scripts/emulator opens them. */
const TESTS = 'grabmux://device-tests'
/** The whole app, but every link shows the clip of the video server. */
const APP_WITH_CLIP = 'grabmux://device-app'

export function AppOrTests() {
  const [Shown, setShown] = useState<ComponentType | null>(null)
  useEffect(() => {
    const choose = async (): Promise<ComponentType> => {
      const address = await Linking.getInitialURL()
      if (address === TESTS) return DeviceTests
      if (address === APP_WITH_CLIP) return loadApp({ changePrograms: await useLocalVideo() })
      return loadApp()
    }
    void choose().then((Chosen) => setShown(() => Chosen))
  }, [])
  return Shown && <Shown />
}

function DeviceTests() {
  const [state, setState] = useState('Testing')
  useEffect(() => void runAll().finally(() => setState('Tested')), [])
  return <Text style={{ margin: 80 }}>{state}</Text>
}
