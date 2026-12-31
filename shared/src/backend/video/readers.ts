import { isKnown, siteOf, type KnownSite } from '@shared/facts/sites/sites'
import { isShortLink, SHORT_LINKS_READER } from '@shared/backend/engines/additions/short-links'

/** The parts of yt-dlp that read a video of a site. Its posts can show something of another one. */
const READERS: Record<KnownSite, string> = {
  youtube: 'youtube.*',
  tiktok: 'tiktok.*',
  facebook: 'facebook,facebook:reel',
  instagram: 'instagram,instagram:story',
  x: 'twitter',
  reddit: 'reddit',
  vimeo: 'vimeo.*',
  dailymotion: 'dailymotion.*',
  twitch: 'twitch.*',
  kick: 'kick.*',
  pinterest: 'pinterest',
  // The first ones are Grabmux's own, see additions/post-sites.ts.
  snapchat: 'snapchat:spotlight,snapchatspotlight',
  linkedin: 'linkedin:post,linkedin',
  threads: 'threads:post',
  bluesky: 'bluesky',
  soundcloud: 'soundcloud',
  bandcamp: 'bandcamp',
  mixcloud: 'mixcloud',
}

/** For a site that Grabmux knows, yt-dlp may use only what belongs to it, and never open another page. */
export function readersFor(videoId: string, link: string): string[] {
  const site = siteOf(videoId)
  if (!videoId || !isKnown(site)) return []
  const own = READERS[site]
  if (!isShortLink(link)) return ['--use-extractors', own]
  if (site === 'soundcloud') {
    // It can also open a set or a person. Then only the name of the list matters.
    const readers = `${SHORT_LINKS_READER},${own},soundcloud:set,soundcloud:user`
    return ['--use-extractors', readers, '--flat-playlist', '--playlist-items', '1']
  }
  return ['--use-extractors', `${SHORT_LINKS_READER},${own}`]
}

/** The same for a list of videos. */
export const listReadersFor = (site: KnownSite): string[] => [
  '--use-extractors',
  `${READERS[site].split(/[.,]/, 1)[0]}.*`,
]
