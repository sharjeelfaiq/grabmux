import { APP_NAME, FEEDBACK_PAGE, REPORT_PAGE } from '@app/app-info'
import type { Metadata } from 'next'
import saved from '@/generated/releases.json'
import type { Releases } from '@/lib/releases'

export { APP_NAME, FEEDBACK_PAGE, REPORT_PAGE }

export const ADDRESS = 'https://grabmux.app'
export const PROJECT = FEEDBACK_PAGE.slice(0, FEEDBACK_PAGE.indexOf('/issues/'))
export const ALL_VERSIONS = `${PROJECT}/releases`
/** Where questions about privacy and copyright go. The owner chose it in GM-075. */
export const CONTACT = `${PROJECT}/issues`

const releases = saved as unknown as Releases
export const { newest, android, versions } = releases

/** The day the privacy, terms and licence pages were last changed. */
export const LEGAL_CHANGED = '2026-12-25'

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
