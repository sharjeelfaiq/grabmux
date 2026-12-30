import { SITE_FACTS } from '@app/facts/sites/site-list'
import type { KnownSite } from '@app/facts/sites/sites'
import { has, isPcAhead } from '@/lib/site'

/** Sites whose lists or live streams the first Android version cannot open. */
const WITH_LISTS: readonly KnownSite[] = ['youtube', 'tiktok', 'facebook']

/** What the published Android app lacks on this site, while Windows is ahead. */
export const missingOnPhone = (site: KnownSite): string =>
  isPcAhead && WITH_LISTS.includes(site) ? ' It cannot open lists or record live streams yet.' : ''

/** Until a published version saves photos of stories (GM-324), all photos stay out. */
const notNow = (not: string[]) =>
  has('storyPhotos') ? not : not.map((text) => (text === 'Photos in posts' ? 'Photos' : text))

export const factsOf = (site: KnownSite) => ({
  ...SITE_FACTS[site],
  not: notNow(SITE_FACTS[site].not),
})
