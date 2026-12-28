import saved from '../content/visits.json' with { type: 'json' }

/** The measurement ID of Google Analytics and the day it was switched on, see docs/website.md. */
export const visits = saved as { id: string | null; since: string | null }

/**
 * The ID for this build. Only the real website counts. Test versions and builds on a PC have none, and
 * the tests of the pages use a made-up one.
 */
export const visitsId =
  process.env.VERCEL_ENV === 'production' ? visits.id : process.env.VISITS_TEST_ID || null

const TAG = 'https://www.googletagmanager.com'
const COUNTER = 'https://*.google-analytics.com'
/** Google's list for Analytics without advertising, without google.com, which only advertising needs. */
const ADDED: Record<string, string> = {
  // Only the script of Analytics, and not the ones of the Tag Manager.
  'script-src': `${TAG}/gtag/`,
  'img-src': `${TAG} ${COUNTER}`,
  'connect-src': `${TAG} ${COUNTER}`,
}

/** The headers for the pages without a script of their own. The ones after them replace these. */
const EVERYWHERE = '/(.*)'

export interface Hosting {
  headers: { source: string; headers: { key: string; value: string }[] }[]
}

/** vercel.json with the addresses of Google Analytics, or without them. /connect never gets them. */
export function allowVisits<T extends Hosting>(hosting: T, isOn: boolean): T {
  const next = structuredClone(hosting)
  for (const { source, headers } of next.headers) {
    const policy = headers.find(({ key }) => key === 'Content-Security-Policy')
    if (!policy || source === '/connect') continue
    const parts = policy.value
      .split('; ')
      .filter((part) => source !== EVERYWHERE || !part.startsWith('script-src '))
    if (source === EVERYWHERE && isOn) parts.splice(1, 0, "script-src 'self'")
    policy.value = parts
      .map((part) => {
        const name = part.split(' ', 1)[0]!
        const added = ADDED[name]
        return added ? `${name} 'self'${isOn ? ` ${added}` : ''}` : part
      })
      .join('; ')
  }
  return next
}
