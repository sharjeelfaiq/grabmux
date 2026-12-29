import { registerRootComponent } from 'expo'
import { AppRegistry } from 'react-native'
import { loadApp, loadShare } from './src/load-app'

// Only the build for the emulator contains the tests of tests/device.
const tests =
  process.env['EXPO_PUBLIC_DEVICE_TESTS'] === '1'
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require('./tests/device') as typeof import('./tests/device'))
    : null

registerRootComponent(tests?.AppOrTests ?? loadApp())
// ShareActivity.kt shows it above other apps.
AppRegistry.registerComponent('share', () => tests?.ShareOrTests ?? loadShare())
