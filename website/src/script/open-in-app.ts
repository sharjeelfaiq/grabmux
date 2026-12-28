import { startIn, withStart } from '@app/facts/sites/link-time'
import { addressOf, checkVideoLink } from '@app/facts/sites/video-link'

export type Device = 'windows' | 'android' | 'other'

/** What the browser says about the device. An iPad says that it is a Mac, and both are "other". */
export const deviceOf = (userAgent: string): Device =>
  /Android/i.test(userAgent) ? 'android' : /Windows NT/i.test(userAgent) ? 'windows' : 'other'

const ANDROID_PAGE = 'https://grabmux.app/download#android'

/**
 * Android can be told what to open when the app is missing. A browser that does not understand it
 * does nothing, so the page always shows the download beside the button.
 */
const onAndroid = (address: string) =>
  `intent://${address.slice('grabmux://'.length)}#Intent;scheme=grabmux;package=app.grabmux;` +
  `S.browser_fallback_url=${encodeURIComponent(ANDROID_PAGE)};end`

interface Result {
  /** What the browser opens, if the app can have this video. */
  opens?: string
  message: string
  isProblem: boolean
}

interface Request {
  text: string
  device: Device
  /** Which apps are published: "Windows 11" or "Windows 11 and Android". */
  systems: string
}

/** Checks the link with the rules and the words of the app. Nothing is sent anywhere. */
export function openInApp({ text, device, systems }: Request): Result {
  const check = checkVideoLink(text)
  if (!check.ok) return { message: check.message, isProblem: true }
  const isPublished = device === 'windows' || (device === 'android' && systems.includes('Android'))
  if (!isPublished) {
    return {
      message: `Grabmux is for ${systems}. Open this page there, or copy the link to that device.`,
      isProblem: true,
    }
  }
  const address = addressOf(withStart(check.url, startIn(text)))
  return {
    opens: device === 'android' ? onAndroid(address) : address,
    message:
      'Your browser may ask whether it may open Grabmux. If nothing happens, Grabmux is not installed here yet.',
    isProblem: false,
  }
}
