/** The sites that Grabmux knows. Each one was tested. */
export const SITES = {
  youtube: 'YouTube',
  tiktok: 'TikTok',
  facebook: 'Facebook',
  instagram: 'Instagram',
  x: 'X',
  reddit: 'Reddit',
  vimeo: 'Vimeo',
  dailymotion: 'Dailymotion',
  twitch: 'Twitch',
  kick: 'Kick',
  pinterest: 'Pinterest',
  snapchat: 'Snapchat',
  linkedin: 'LinkedIn',
  threads: 'Threads',
  bluesky: 'Bluesky',
  soundcloud: 'SoundCloud',
  bandcamp: 'Bandcamp',
  mixcloud: 'Mixcloud',
} as const
export type KnownSite = keyof typeof SITES
export const SITE_IDS = Object.keys(SITES) as [KnownSite, ...KnownSite[]]

/** Every other site has its address as its name, like "films.example". Nobody tested those. */
export type Site = KnownSite | `${string}.${string}`
export const isKnown = (site: string): site is KnownSite =>
  (SITE_IDS as readonly string[]).includes(site)
export const nameOfSite = (site: Site): string => (isKnown(site) ? SITES[site] : site)

/** Those with an optional sign-in. The others show everything that Grabmux saves without one. */
export const SIGN_IN_SITES = [
  'youtube',
  'tiktok',
  'facebook',
  'instagram',
  'x',
  'reddit',
] as const satisfies KnownSite[]
export type SignInSite = (typeof SIGN_IN_SITES)[number]
export const hasSignIn = (site: Site): site is SignInSite =>
  (SIGN_IN_SITES as readonly Site[]).includes(site)

/** Those with only sound. */
export const isMusic = (site: Site): boolean =>
  site === 'soundcloud' || site === 'bandcamp' || site === 'mixcloud'

export const SITE_NAMES = Object.values(SITES).join(', ')

/** For the first screen, which has no room for all of them. The page About Grabmux has the others. */
export const MAIN_SITES = `${Object.values(SITES).slice(0, 4).join(', ')} and ${SITE_IDS.length - 4} other sites`

/** As in a sentence: "YouTube, TikTok or Vimeo". */
export const ALL_SITES = Object.values(SITES)
  .join(', ')
  .replace(/, (?=\w+$)/, ' or ')

/**
 * Grabmux names a video by its site and by what that site calls it, like "tiktok:7301234567890". A
 * video of YouTube has only its own ID, as before there were other sites.
 */
export const siteOf = (videoId: string): Site => {
  if (videoId.startsWith(OTHER)) {
    const [host = ''] = videoId.slice(OTHER.length).split('/', 1)
    return host.replace(/^(www|m)\./, '') as Site
  }
  const [site = ''] = videoId.split(':', 1)
  return videoId.includes(':') && isKnown(site) ? site : 'youtube'
}

/** Before the whole address of a video, on a site that nobody tested. */
export const OTHER = 'other:'
export const isUntested = (videoId: string): boolean => videoId.startsWith(OTHER)

export const videoIdFor = (site: KnownSite, id: string): string =>
  site === 'youtube' ? id : `${site}:${id}`

/**
 * A video whose address a stranger can choose. Every page can do that, and on Bluesky each account can
 * have a server of its own. See backend/engines/additions/only-public.ts.
 */
export const isAnywhere = (videoId: string): boolean =>
  isUntested(videoId) || siteOf(videoId) === 'bluesky'

/** What the site itself calls the video. */
export const idOnSite = (videoId: string): string =>
  siteOf(videoId) === 'youtube' ? videoId : videoId.slice(videoId.indexOf(':') + 1)

/** One of several videos in a post is named by its place there, like "instagram:CKitePost01#2". */
export const partFor = (videoId: string, place: number | string): string => `${videoId}#${place}`
/** Only YouTube knows which video a clip belongs to, so until it is read it has a name of its own. */
export const CLIP = 'clip/'
export const isClip = (videoId: string): boolean => videoId.startsWith(CLIP)

/** Stories and highlights of Instagram have the name of their page. */
export const isStory = (videoId: string): boolean => videoId.startsWith('instagram:stories/')

export const partOf = (videoId: string): number | undefined => {
  const place = /#(\d+)$/.exec(videoId)?.[1]
  return place ? Number(place) : undefined
}
