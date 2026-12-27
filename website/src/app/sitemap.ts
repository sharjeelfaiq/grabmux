import type { MetadataRoute } from 'next'
import changed from '@/content/changed.json'
import { PROBLEMS } from '@/content/problems'
import type { Changed } from '@/lib/page-text'
import { addressOf, android, LEGAL_CHANGED, newest } from '@/lib/site'

export const dynamic = 'force-static'

const PAGES = ['/', '/download', '/help', '/releases', '/sites', '/reliability']
const LEGAL = ['/privacy', '/terms', '/licences']
/** A new version changes these by itself, without a change by us. */
const WITH_VERSIONS = ['/', '/download', '/releases']

/**
 * The day of the last real change. The day of the build says nothing, so it is never used. A new page
 * has none until `npm run page-dates` ran, and a test asks for it.
 */
function changedOn(path: string): string | undefined {
  if (LEGAL.includes(path)) return LEGAL_CHANGED
  const ours = (changed as Changed)[path]?.day
  if (!ours) return undefined
  const published = [newest, android].map((app) => app?.publishedAt.slice(0, 10) ?? '')
  return [ours, ...(WITH_VERSIONS.includes(path) ? published : [])].sort().at(-1)!
}

export default function sitemap(): MetadataRoute.Sitemap {
  const problems = PROBLEMS.map((kind) => `/help/${kind}`)
  return [...PAGES, ...LEGAL, ...problems].map((path) => {
    const lastModified = changedOn(path)
    return { url: addressOf(path), ...(lastModified && { lastModified }) }
  })
}
