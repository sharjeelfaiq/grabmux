import { useEffect, useState } from 'react'
import { Linking, Text } from 'react-native'
import { loadApp } from '../../src/load-app'
import { runAll } from './harness'
import './programs'
import './backend'

/** This address starts the tests instead of the app. scripts/emulator opens it. */
const ADDRESS = 'grabmux://device-tests'

let App: ReturnType<typeof loadApp> | undefined

export function AppOrTests() {
  const [address, setAddress] = useState<string | null>()
  useEffect(() => void Linking.getInitialURL().then(setAddress), [])
  if (address === undefined) return null
  if (address === ADDRESS) return <DeviceTests />
  // Not before, because the tests start a backend of their own.
  App ??= loadApp()
  return <App />
}

function DeviceTests() {
  const [state, setState] = useState('Testing')
  useEffect(() => void runAll().finally(() => setState('Tested')), [])
  return <Text style={{ margin: 80 }}>{state}</Text>
}
