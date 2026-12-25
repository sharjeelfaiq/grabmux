import { APP_NAME, FEEDBACK_PAGE, REPORT_PAGE, WEBSITE } from '@app/app-info'
import { compareVersions } from '@app/backend/engines/version'
import type { Metadata } from 'next'
import saved from '@/generated/releases.json'
import type { Releases } from '@/lib/releases'

export { APP_NAME, FEEDBACK_PAGE, REPORT_PAGE }

export const ADDRESS = WEBSITE
export const PROJECT = FEEDBACK_PAGE.slice(0, FEEDBACK_PAGE.indexOf('/issues/'))
export const ALL_VERSIONS = `${PROJECT}/releases`
/** Where questions about privacy and copyright go. The owner chose it in GM-075. */
export const CONTACT = `${PROJECT}/issues`

const releases = saved as unknown as Releases
export const { newest, android, versions } = releases

/** The day the privacy, terms and licence pages were last changed. */
export const LEGAL_CHANGED = '2026-12-25'

/**
 * The first version that saves from TikTok, Facebook and Instagram and understands the address of
 * "Open in Grabmux". Until it is published, the pages do not speak of any of this. Change the
 * number if the version gets another one.
 */
const SITES_SINCE = '1.6.0'
export const hasSites = compareVersions(newest.version, SITES_SINCE) >= 0

export const dayText = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date))

interface PageFacts {
  /** Without a slash at the end. The home page is "/". */
  path: string
  title: string
  description: string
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
