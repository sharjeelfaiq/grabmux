import { isSinceSites } from './releases.ts'

interface Size {
  width: number
  height: number
}
interface Picture {
  /** In docs/design, for each theme. */
  file: (theme: string) => string
  size: Size
  /** The part that stays readable on a phone. */
  small: Size & { left: number; top: number }
}
export type Screen = 'start' | 'video' | 'downloading'

const before = (screen: string): Picture => ({
  file: (theme) => `pictures/${theme}-${screen}.webp`,
  size: { width: 944, height: 712 },
  // Beside the menu.
  small: { left: 200, top: 34, width: 728, height: 576 },
})
const now = (screen: string, small: Picture['small']): Picture => ({
  file: (theme) => `new/pc-${theme}-${screen}.webp`,
  size: { width: 1180, height: 800 },
  small,
})

/** The Android app has had the new design from its first version on. */
export const PHONE_SIZE: Size = { width: 412, height: 892 }
export const phonePicture = (theme: string, screen: Screen) =>
  `new/phone-${theme}-${screen === 'start' ? 'first' : screen}.webp`

/** The pictures that look like the newest published version. */
export const picturesOf = (version: string): Record<Screen, Picture> =>
  isSinceSites(version)
    ? {
        start: now('first', { left: 40, top: 130, width: 560, height: 580 }),
        downloading: now('downloading', { left: 16, top: 190, width: 640, height: 480 }),
        video: now('video', { left: 672, top: 24, width: 508, height: 776 }),
      }
    : { start: before('start'), downloading: before('downloading'), video: before('video') }
