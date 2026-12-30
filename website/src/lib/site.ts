import { APP_NAME, FEEDBACK_PAGE, REPORT_PAGE, WEBSITE } from '@app/app-info'
import type { Metadata } from 'next'
import saved from '@/generated/releases.json'
import { SITE_IDS, type KnownSite } from '@app/facts/sites/sites'
import { FUNCTIONS, hasSince, type FunctionName, type System } from '@/lib/functions'
import type { Releases } from '@/lib/releases'
import { visits, visitsId } from '@/lib/visits'

export { APP_NAME, FEEDBACK_PAGE, REPORT_PAGE }

export const ADDRESS = WEBSITE
export const PROJECT = FEEDBACK_PAGE.slice(0, FEEDBACK_PAGE.indexOf('/issues/'))
export const ALL_VERSIONS = `${PROJECT}/releases`
/** Who made Grabmux. The footer of every page leads to /about, and that page leads there. */
export const MAKER = { name: 'Sharjeel Faiq', address: 'https://github.com/sharjeelfaiq' }
/** Where questions about privacy and copyright go. The owner chose it in GM-075. */
export const CONTACT = `${PROJECT}/issues`
/** GitHub shows SECURITY.md there, with its private form. */
export const SECURITY_PAGE = `${PROJECT}/security/policy`

const releases = saved as unknown as Releases & { countedOn: string }
export const { newest, versions, downloads, countedOn } = releases
// Both apps are published, and every page speaks of both.
if (!releases.android) throw new Error('GitHub has no Android version')
export const android = releases.android

/** The day the privacy, terms and licence pages were last changed. */
const TEXT_CHANGED = '2026-12-30'
/** They say more from the day on which the versions with the new functions are published. */
const FUNCTIONS_CAME = versions
  .filter(
    ({ system, version }) =>
      version === (system === 'Windows' ? FUNCTIONS.look.windows : FUNCTIONS.look.android),
  )
  .map(({ publishedAt }) => publishedAt.slice(0, 10))
/** Counting visits changes the privacy page on the day it is switched on. */
export const LEGAL_CHANGED = [
  TEXT_CHANGED,
  ...FUNCTIONS_CAME,
  ...(visitsId && visits.since ? [visits.since] : []),
].reduce((last, day) => (day > last ? day : last))

const published = { windows: newest.version, android: android.version }
const isAllShown = process.env.SHOW_ALL === '1'
/** Whether the published version for this system has a function. See functions.ts. */
export const hasOn = (system: System, name: FunctionName) =>
  hasSince(FUNCTIONS[name], system, published, isAllShown)
/** Whether at least one published app has it. */
export const has = (name: FunctionName) => hasOn('windows', name) || hasOn('android', name)
/** The oldest Android that the app runs on. */
export const OLDEST_ANDROID = has('android8') ? 8 : 10

const SYSTEM_NAMES = { windows: 'Windows', android: 'Android' } as const
/** The only system with a function that both shall have, while the other one still waits for it. */
export function onlyOn(name: FunctionName): 'Windows' | 'Android' | null {
  const since: Partial<Record<System, string>> = FUNCTIONS[name]
  if (!since.windows || !since.android || !has(name)) return null
  const [missing] = (['windows', 'android'] as const).filter((system) => !hasOn(system, name))
  return missing ? SYSTEM_NAMES[missing === 'windows' ? 'android' : 'windows'] : null
}
/** After a function that only one of the two published apps has yet. */
export const forNow = (name: FunctionName) => {
  const system = onlyOn(name)
  return system ? ` For now, only on ${system}.` : ''
}

/** The systems with a published app, as in a sentence. */
export const systems = 'Windows 11 and Android'

const FIRST_SITES: readonly KnownSite[] = ['youtube', 'tiktok', 'facebook', 'instagram']
/** The sites of the newest published version for each system. */
export const PUBLISHED_SITES: Record<System, readonly KnownSite[]> = {
  windows: hasOn('windows', 'sites') ? SITE_IDS : ['youtube'],
  android: hasOn('android', 'sites') ? SITE_IDS : FIRST_SITES,
}
export const shownSites = SITE_IDS.filter((site) =>
  Object.values(PUBLISHED_SITES).some((sites) => sites.includes(site)),
)
/** While Windows has all sites, lists and live streams, and the published Android app does not. */
export const isPcAhead = hasOn('windows', 'sites') && !hasOn('android', 'sites')

export const dayText = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date))

/** What Grabmux is. The README and docs/launch use the same words (GM-414). */
export const SENTENCE = `Grabmux is a free, open-source app for ${systems} that saves public videos you own or have permission to save.`
export const DESCRIPTION = `${SENTENCE} No account and no ads.`

/** The full address of a page, in the form that search engines shall use: without a slash at the end. */
export const addressOf = (path: string) => (path === '/' ? ADDRESS : ADDRESS + path)

export interface PageFacts {
  /** Without a slash at the end. The home page is "/". */
  path: string
  title: string
  description: string
  /** The heading, for a page below another one. */
  heading?: string
}

export function pageMetadata({ path, title, description }: PageFacts): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      siteName: APP_NAME,
      url: path,
      title,
      description,
      images: [
        {
          url: '/share.jpg',
          width: 1200,
          height: 630,
          alt: 'The Grabmux logo beside a running download in the app',
        },
      ],
    },
    twitter: { card: 'summary_large_image' },
  }
}
