import type { GrabmuxApi } from '@shared/api'

declare global {
  /** On Windows the preload script puts it on the page, and on Android the start of the app. */
  var grabmux: GrabmuxApi
}
