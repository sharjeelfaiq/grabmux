// @ts-expect-error It has no types.
import { AccessibilityInfo, AppState } from 'react-native-web'
// @ts-expect-error It has no types.
export * from 'react-native-web'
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

// What react-native-web misses, and the screens use.
const listen = AppState.addEventListener.bind(AppState) as (...input: unknown[]) => unknown
AppState.addEventListener = (name: string, listener: () => void) =>
  name === 'focus' ? { remove: () => undefined } : listen(name, listener)
// A browser says that there is always one.
AccessibilityInfo.isScreenReaderEnabled = () => Promise.resolve(location.hash.includes('reader'))
AccessibilityInfo.getRecommendedTimeoutMillis = (usual: number) => Promise.resolve(usual)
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
