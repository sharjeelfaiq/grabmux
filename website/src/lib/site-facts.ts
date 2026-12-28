import { SITE_FACTS } from '@app/facts/sites/site-list'
import type { KnownSite } from '@app/facts/sites/sites'
import { hasMoreSites, isPcAhead } from '@/lib/site'

const SOUND = 'Only the sound of a video'

/**
 * What the versions before SITES_SINCE and MORE_SITES_SINCE in releases.ts do with their sites. They
 * cannot open lists or record streams. This is not needed any more when both newer ones are published.
 */
const BEFORE: Partial<Record<KnownSite, { works: string[]; not: string[] }>> = {
  youtube: {
    works: ['Videos and Shorts', 'Live streams that have ended', SOUND, 'Subtitles'],
    not: [
      'Playlists and channels',
      'Running live streams',
      'Private, paid and members-only videos',
    ],
  },
  tiktok: {
    works: ['Videos', SOUND, 'The sound of a post with photos'],
    not: ['Profiles', 'Live streams', 'Photos', 'Private videos', 'Many episodes of short dramas'],
  },
  facebook: {
    works: ['Videos and Reels', 'Videos in public posts', SOUND],
    not: ['Pages and profiles', 'Stories', 'Live streams', 'Photos', 'Private videos and groups'],
  },
}

/** Photos of stories (GM-324) are in no published version yet. Take this out when one has them. */
const withoutPhotos = (not: string[]) =>
  not.map((text) => (text === 'Photos in posts' ? 'Photos' : text))

/** What the published Android app lacks on this site, while Windows is ahead. */
export const missingOnPhone = (site: KnownSite): string =>
  isPcAhead && BEFORE[site] ? ' It cannot open lists or record live streams yet.' : ''

export const factsOf = (site: KnownSite) => ({
  ...SITE_FACTS[site],
  not: withoutPhotos(SITE_FACTS[site].not),
  ...(hasMoreSites ? undefined : BEFORE[site]),
})
