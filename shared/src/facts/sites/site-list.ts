import { longDay } from '@shared/common/long-day'
import type { KnownSite } from './sites'

type System = 'windows' | 'android'

/** What Grabmux can do with a site. The apps and the website show the same list. */
interface SiteFacts {
  works: string[]
  /** What people may expect and Grabmux does not do. */
  not: string[]
  signIn: string
  /** The day of the last try with real videos of the site. Null where nobody has tried it yet. */
  tried: Record<System, string | null>
  /**
   * Set when a site has changed and most videos fail. The website shows it as soon as this is on
   * `main`. docs/maintenance.md says what else to do.
   */
  broken?: { since: string; what: string }
}

const SOUND = 'Only the sound of a video'
const LIVE = 'Running live streams'

export const SITE_FACTS: Record<KnownSite, SiteFacts> = {
  youtube: {
    works: [
      'Videos and Shorts',
      'Playlists and channels',
      `${LIVE}, and those that have ended`,
      SOUND,
      'Subtitles',
    ],
    not: ['Private, paid and members-only videos'],
    signIn: 'Not needed. It can help when YouTube asks for proof that you are not a bot.',
    tried: { windows: '2026-12-23', android: '2026-12-25' },
  },
  tiktok: {
    works: ['Videos', 'Public profiles', LIVE, SOUND, 'The sound of a post with photos'],
    not: ['Lists of one sound or tag', 'Photos', 'Private videos', 'Many episodes of short dramas'],
    signIn: 'Seldom needed. TikTok asks for it for some videos.',
    tried: { windows: '2026-12-26', android: '2026-12-25' },
  },
  facebook: {
    works: ['Videos and Reels', 'Videos in public posts', LIVE, SOUND],
    not: ['Pages and profiles', 'Stories', 'Photos', 'Private videos and groups'],
    signIn: 'Sometimes needed. Facebook shows many videos only to people who are signed in.',
    tried: { windows: '2026-12-26', android: '2026-12-25' },
  },
  instagram: {
    works: [
      'Reels and videos in posts',
      'All videos of one post',
      'Stories and highlights of public accounts, with a sign-in',
      SOUND,
    ],
    not: ['Profiles', 'Live streams', 'Photos in posts', 'Private accounts'],
    signIn: 'Often needed. Instagram asks for it after a few videos, and always for stories.',
    tried: { windows: '2026-12-26', android: '2026-12-25' },
  },
  x: {
    works: ['Videos and GIFs in public posts', 'All videos of one post', SOUND],
    not: ['Accounts and lists', 'Live streams and Spaces', 'Photos', 'Protected accounts'],
    signIn: 'Seldom needed. X asks for it for posts for adults.',
    tried: { windows: '2026-12-26', android: null },
  },
  reddit: {
    works: ['Videos that were uploaded to Reddit', 'All videos of one post', SOUND],
    not: ['Communities and people', 'Videos of other sites', 'Photos', 'Private communities'],
    signIn: 'Sometimes needed. Reddit refuses many connections without one.',
    tried: { windows: null, android: null },
  },
  vimeo: {
    works: [
      'Videos',
      'Profiles, channels and showcases',
      'Videos with a password that you know',
      SOUND,
      'Subtitles',
    ],
    not: [
      'Videos that are sold, rented or copy-protected',
      'Videos that may be shown only on some websites',
      'Live events',
    ],
    signIn: 'Not offered. Grabmux saves what Vimeo shows to everyone.',
    tried: { windows: '2026-12-26', android: null },
  },
  dailymotion: {
    works: ['Videos', 'Profiles and playlists', SOUND, 'Subtitles'],
    not: ['Live streams', 'Private videos'],
    signIn: 'Not offered. Grabmux saves what Dailymotion shows to everyone.',
    tried: { windows: '2026-12-26', android: null },
  },
  twitch: {
    works: ['Clips', 'Recordings of finished streams', LIVE, 'Channels and collections', SOUND],
    not: ['Recordings for subscribers only'],
    signIn: 'Not offered. Grabmux saves what Twitch shows to everyone.',
    tried: { windows: '2026-12-26', android: null },
  },
  kick: {
    works: ['Clips', 'Recordings of finished streams', LIVE, 'Channels', SOUND],
    not: ['Recordings for subscribers only'],
    signIn: 'Not offered. Grabmux saves what Kick shows to everyone.',
    tried: { windows: '2026-12-26', android: null },
  },
  pinterest: {
    works: ['Pins with a video', SOUND],
    not: ['Boards and profiles', 'Photos', 'Videos of other sites'],
    signIn: 'Not offered. Grabmux saves what Pinterest shows to everyone.',
    tried: { windows: '2026-12-26', android: null },
  },
  snapchat: {
    works: ['Spotlight videos', SOUND],
    not: ['Stories', 'Profiles', 'Anything that needs the Snapchat app'],
    signIn: 'Not offered. Grabmux saves what Snapchat shows to everyone.',
    tried: { windows: '2026-12-26', android: null },
  },
  linkedin: {
    works: ['Videos in public posts', SOUND],
    not: ['People and companies', 'LinkedIn Learning', 'Events and live videos', 'Photos'],
    signIn: 'Not offered. Grabmux saves what LinkedIn shows to everyone.',
    tried: { windows: '2026-12-26', android: null },
  },
  threads: {
    works: ['Videos in public posts', 'All videos of one post', SOUND],
    not: ['Accounts and feeds', 'Photos', 'Accounts that want a sign-in'],
    signIn: 'Not offered. Grabmux saves what Threads shows to everyone.',
    tried: { windows: '2026-12-31', android: null },
  },
  bluesky: {
    works: ['Videos in public posts', 'All videos of one post', SOUND],
    not: ['Accounts and feeds', 'Photos', 'Accounts that want a sign-in'],
    signIn: 'Not offered. Grabmux saves what Bluesky shows to everyone.',
    tried: { windows: '2026-12-26', android: null },
  },
  soundcloud: {
    works: ['Tracks that everyone can hear in full', 'Sets and profiles'],
    not: [
      'Private tracks',
      'Tracks that play only for 30 seconds without a subscription',
      'Copy-protected tracks',
    ],
    signIn: 'Not offered. Grabmux saves what SoundCloud plays to everyone.',
    tried: { windows: '2026-12-26', android: null },
  },
  bandcamp: {
    works: [
      'Tracks that everyone can hear',
      'Albums',
      'The best file of a track that is given away',
    ],
    not: ['Whole artists', 'Tracks that play only after they were bought'],
    signIn: 'Not offered. Grabmux saves what Bandcamp plays to everyone.',
    tried: { windows: '2026-12-26', android: null },
  },
  mixcloud: {
    works: ['Shows and mixes that everyone can hear', 'Playlists and profiles'],
    not: ['Shows for subscribers only', 'Live shows'],
    signIn: 'Not offered. Grabmux saves what Mixcloud plays to everyone.',
    tried: { windows: '2026-12-26', android: null },
  },
}

/** One sentence about the last try on one system. */
export function triedText(site: KnownSite, system: System): string {
  const day = SITE_FACTS[site].tried[system]
  return day ? `Last tried on ${longDay(day)}.` : 'Not tried with real videos yet.'
}

/** Null while the site works. */
export function brokenText(site: KnownSite): string | null {
  const { broken } = SITE_FACTS[site]
  return broken ? `Known problem since ${longDay(broken.since)}: ${broken.what}` : null
}
