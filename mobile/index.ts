import { registerRootComponent } from 'expo'
import { App } from './src/app'

// Only the build for the emulator contains the tests of tests/device.
registerRootComponent(
  process.env['EXPO_PUBLIC_DEVICE_TESTS'] === '1'
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require('./tests/device') as typeof import('./tests/device')).AppOrTests
    : App,
)
