// @ts-expect-error It has no types.
export * from 'react-native-web'
export const PermissionsAndroid = {
  PERMISSIONS: { POST_NOTIFICATIONS: 'notifications' },
  check: () => Promise.resolve(!location.hash.includes('no-notifications')),
  request: () => Promise.resolve('denied'),
}
export const TurboModuleRegistry = { get: () => null, getEnforcing: () => null }
