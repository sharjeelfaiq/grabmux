// @ts-expect-error It has no types.
import * as Web from 'react-native-web'
import { FONT_SCALE } from './letters'
// @ts-expect-error It has no types.
export * from 'react-native-web'
export { Text, TextInput } from './letters'
const { AccessibilityInfo, AppState, useWindowDimensions: useWebDimensions } = Web
export const PermissionsAndroid = {
  PERMISSIONS: { POST_NOTIFICATIONS: 'notifications' },
  check: () => Promise.resolve(!location.hash.includes('no-notifications')),
  request: () => Promise.resolve('denied'),
}
export const ToastAndroid = { LONG: 1, show: () => undefined }
// Only a phone has a place for errors that nobody caught.
Object.assign(globalThis, {
  ErrorUtils: { getGlobalHandler: () => undefined, setGlobalHandler: () => undefined },
})
export const TurboModuleRegistry = { get: () => null, getEnforcing: () => null }

/** A browser does not know the size of letters that is set in Android. */
export const PixelRatio = { getFontScale: () => FONT_SCALE }
export const useWindowDimensions = () => ({ ...useWebDimensions(), fontScale: FONT_SCALE })

// What react-native-web misses, and the screens use.
const listen = AppState.addEventListener.bind(AppState) as (...input: unknown[]) => unknown
AppState.addEventListener = (name: string, listener: () => void) =>
  name === 'focus' ? { remove: () => undefined } : listen(name, listener)
// A browser says that there is always one.
AccessibilityInfo.isScreenReaderEnabled = () => Promise.resolve(location.hash.includes('reader'))
AccessibilityInfo.getRecommendedTimeoutMillis = (usual: number) => Promise.resolve(usual)
AccessibilityInfo.sendAccessibilityEvent = () => undefined
// It answers later there, and React Native at once.
type Answer = (x: number, y: number, width: number, height: number) => void
Object.defineProperty(HTMLElement.prototype, 'measureInWindow', {
  set: () => undefined,
  get(this: HTMLElement) {
    return (answer: Answer) => {
      const { x, y, width, height } = this.getBoundingClientRect()
      answer(x, y, width, height)
    }
  },
})
