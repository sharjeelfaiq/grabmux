import { useEffect, useState } from 'react'
import { Linking, Text } from 'react-native'
import { App } from '../../src/app'
import { runAll } from './harness'
import './programs'
import './backend'

/** This address starts the tests instead of the app. scripts/emulator opens it. */
const ADDRESS = 'grabmux://device-tests'

export function AppOrTests() {
  const [address, setAddress] = useState<string | null>()
  useEffect(() => void Linking.getInitialURL().then(setAddress), [])
  if (address === undefined) return null
  return address === ADDRESS ? <DeviceTests /> : <App />
}

function DeviceTests() {
  const [state, setState] = useState('Testing')
  useEffect(() => void runAll().finally(() => setState('Tested')), [])
  return <Text style={{ margin: 80 }}>{state}</Text>
}
