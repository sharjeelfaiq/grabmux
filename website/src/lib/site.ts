import { APP_NAME, FEEDBACK_PAGE, REPORT_PAGE, WEBSITE } from '@app/app-info'
import type { Metadata } from 'next'
import saved from '@/generated/releases.json'
import { LOOK } from '@app/facts/app/function-parts'
import { SITE_IDS, type KnownSite } from '@app/facts/sites/sites'
import { isFrom, isSinceMoreSites, isSinceSites, type Releases } from '@/lib/releases'
import { visits, visitsId } from '@/lib/visits'

export { APP_NAME, FEEDBACK_PAGE, REPORT_PAGE }

export const ADDRESS = WEBSITE
export const PROJECT = FEEDBACK_PAGE.slice(0, FEEDBACK_PAGE.indexOf('/issues/'))
export const ALL_VERSIONS = `${PROJECT}/releases`
/** Who made Grabmux. The footer of every page leads there. */
export const MAKER = { name: 'Sharjeel Faiq', address: 'https://github.com/sharjeelfaiq' }
/** Where questions about privacy and copyright go. The owner chose it in GM-075. */
export const CONTACT = `${PROJECT}/issues`
/** GitHub shows SECURITY.md there, with its private form. */
export const SECURITY_PAGE = `${PROJECT}/security/policy`

const releases = saved as unknown as Releases & { countedOn: string }
export const { newest, android, versions, downloads, countedOn } = releases

/** The day the privacy, terms and licence pages were last changed. */
const TEXT_CHANGED = '2026-12-26'
/** Counting visits changes the privacy page on the day it is switched on. */
export const LEGAL_CHANGED =
  visitsId && visits.since && visits.since > TEXT_CHANGED ? visits.since : TEXT_CHANGED

/** Whether the newest version is one of those that SITES_SINCE in releases.ts explains. */
export const hasSites = isSinceSites(newest.version)

/**
 * While the Android app is published and Windows still has the version before that. Android has the
 * other sites, MP3 and the new design since its first version.
 */
export const isAndroidAhead = android !== null && !hasSites

/** The systems with a published app, as in a sentence. */
export const systems = android ? 'Windows 11 and Android' : 'Windows 11'

const FIRST_SITES: readonly KnownSite[] = ['youtube', 'tiktok', 'facebook', 'instagram']
/** Sites that came with the versions of LOOK. */
const NEXT_SITES: readonly KnownSite[] = ['threads']
const sitesFrom = (version: string, since: string) =>
  SITE_IDS.filter((site) => !NEXT_SITES.includes(site) || isFrom(version, since))
/** The sites of the newest published version for each system. */
export const PUBLISHED_SITES = {
  windows: hasSites ? sitesFrom(newest.version, LOOK.windows) : (['youtube'] as const),
  android:
    android === null
      ? []
      : isSinceMoreSites(android.version)
        ? sitesFrom(android.version, LOOK.phone)
        : FIRST_SITES,
}
const isPublished = (site: KnownSite) =>
  Object.values(PUBLISHED_SITES).some((sites: readonly KnownSite[]) => sites.includes(site))
export const shownSites = SITE_IDS.filter(isPublished)
/** Whether a published version has the sites after the first four, and the messages about them. */
export const hasMoreSites = shownSites.length > FIRST_SITES.length

/** From here on, both published apps have the same functions, except for what a phone or a PC lacks. */
export const isBothNew = hasSites && android !== null && isSinceMoreSites(android.version)

/** While Windows has the other sites, lists and live streams, and the published Android app does not. */
export const isPcAhead = hasSites && android !== null && !isBothNew
/** After a function that the published Android app does not have yet. */
export const ONLY_PC = isPcAhead ? ' For now, only on Windows.' : ''

export const dayText = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date))

/** What Grabmux is. The README and docs/launch use the same words (GM-414). */
export const SENTENCE = `Grabmux is a free, open-source app for ${systems} that saves public ${hasMoreSites ? '' : 'YouTube '}videos you own or have permission to save.`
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
