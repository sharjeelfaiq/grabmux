import { z } from 'zod'
import type { FailureKind } from './failures'

/** How a download ended. It says nothing about the video. */
export type Ended = 'saved' | FailureKind

/** So many of the last ones are counted. */
export const COUNTED = 100

const FROM_SITE: ReadonlySet<Ended> = new Set<Ended>([
  'private',
  'removed',
  'unavailable',
  'refused-site',
  'home-address',
  'not-public',
  'withheld',
  'members-only',
  'purchase',
  'preview',
  'password',
  'wrong-password',
  'region',
  'live',
  'not-live',
  'upcoming',
  'drm',
  'age-check',
  'sign-in',
  'story',
  'story-ended',
  'account-check',
  'no-video',
  'elsewhere',
  'bot-check',
  'no-files',
  'rate-limit',
  'server',
  'refused',
])
const FROM_DEVICE: ReadonlySet<Ended> = new Set<Ended>([
  'network',
  'proxy',
  'proxy-kind',
  'disk-full',
  'file-too-large',
  'folder',
])

export const healthSchema = z.object({
  /** Errors that nobody expected and that are kept for a report. */
  crashes: z.number(),
  saved: z.number(),
  /** The site did not give the video. */
  site: z.number(),
  /** The connection or this device was in the way. */
  device: z.number(),
  /** Everything else is the fault of Grabmux, also a reason that nobody has sorted yet. */
  grabmux: z.number(),
})
export type Health = z.infer<typeof healthSchema>

/** Who was in the way, as the report names it. */
export const causeOf = (ended: Ended) => {
  if (ended === 'saved') return 'saved'
  if (FROM_SITE.has(ended)) return 'site'
  return FROM_DEVICE.has(ended) ? 'device' : 'grabmux'
}

export function healthOf(ends: Ended[], crashes: number): Health {
  const health: Health = { crashes, saved: 0, site: 0, device: 0, grabmux: 0 }
  for (const ended of ends) health[causeOf(ended)]++
  return health
}

export const countDownloads = ({ saved, site, device, grabmux }: Health): number =>
  saved + site + device + grabmux

/** Like "Last 12 downloads: 10 saved, 1 refused by the site, 1 failed because of Grabmux". */
export function healthInWords(health: Health): string {
  const { saved, site, device, grabmux } = health
  const count = countDownloads(health)
  const parts = [
    `${saved} saved`,
    site > 0 && `${site} refused by the site`,
    device > 0 && `${device} stopped by the connection or this device`,
    `${grabmux} failed because of Grabmux`,
  ]
  const head = count === 1 ? 'Last download' : `Last ${count} downloads`
  return `${head}: ${parts.filter((part) => part !== false).join(', ')}`
}
