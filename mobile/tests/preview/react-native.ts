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
export const TurboModuleRegistry = { get: () => null, getEnforcing: () => null }

// What react-native-web misses, and the screens use.
const listen = AppState.addEventListener.bind(AppState) as (...input: unknown[]) => unknown
AppState.addEventListener = (name: string, listener: () => void) =>
  name === 'focus' ? { remove: () => undefined } : listen(name, listener)
AccessibilityInfo.getRecommendedTimeoutMillis = (usual: number) => Promise.resolve(usual)
