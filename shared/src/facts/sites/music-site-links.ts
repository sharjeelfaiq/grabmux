import { problem, video, type SiteLinks, type Target } from './link-parts'
import { parseUrl } from './parse-url'

/** What a Share button makes. Only SoundCloud knows what it means. */
const SHORT = /^[\w-]{4,60}$/
const ON_SOUNDCLOUD = /^[\w-]{1,100}\/[\w-]{1,255}$/
const SOUNDCLOUD_PAGES =
  /^(|charts|discover|feed|imprint|jobs|logout|messages|mobile|notifications|pages|people|popular|premium|pro|search|settings|signin|stations|stream|tags|terms-of-use|upload|you)$/
/** Someone who shares a private track sends a link with such a word at its end. */
const SECRET = /^s-\w+$/

function readSoundCloud({ hostname, searchParams: asked }: URL, parts: string[]): Target {
  const [first = '', second = '', third] = parts.map((part) => part.toLowerCase())
  if (/^on\./i.test(hostname)) return video(parts[0], SHORT, 'on.soundcloud.com/')
  if (/^w\./i.test(hostname)) {
    const inside = parseUrl(asked.get('url') ?? '')
    const isTheirs = inside && /^(api\.)?soundcloud\.com$/i.test(inside.hostname)
    return isTheirs
      ? readSoundCloud(inside, inside.pathname.split('/').filter(Boolean))
      : problem('no-video')
  }
  if (/^api/i.test(hostname)) {
    if (asked.has('secret_token')) return problem('private')
    return first === 'playlists'
      ? problem('playlist')
      : video(/(\d+)$/.exec(second)?.[1], /^\d+$/, 'tracks/')
  }
  if (SOUNDCLOUD_PAGES.test(first)) return problem('no-video')
  if (SECRET.test(parts.at(-1) ?? '')) return problem('private')
  if (!second || second === 'tracks') return problem('channel')
  if (second === 'sets' && third) return problem('playlist')
  if (
    /^(albums|comments|followers|following|likes|popular-tracks|reposts|sets|spotlight)$/.test(
      second,
    )
  )
    return problem('list')
  return video(`${first}/${second}`, ON_SOUNDCLOUD)
}

const ON_BANDCAMP = /^[a-z\d-]{1,63}\/[\w-]{1,255}$/

/** Every artist has an address of their own. */
function readBandcamp({ hostname }: URL, [first = '', second = '']: string[]): Target {
  const artist = /^(.+)\.bandcamp\.com$/i.exec(hostname)?.[1]?.toLowerCase()
  if (!artist || /^(www|blog|daily|get|help)$/.test(artist)) return problem('no-video')
  if (first === 'track') return video(`${artist}/${second}`, ON_BANDCAMP)
  if (first === 'album') return problem('playlist')
  return problem(first === '' || first === 'music' ? 'channel' : 'no-video')
}

/** Names on Mixcloud can have letters of every language. */
const ON_MIXCLOUD = /^[\p{L}\p{M}\p{N}_-]{1,80}\/[\p{L}\p{M}\p{N}_-]{1,255}$/u
const MIXCLOUD_PAGES =
  /^(|about|advertise|categories|competitions|dashboard|discover|genres|login|notifications|pro|search|select|settings|signup|terms|upload)$/

function readMixcloud({ hostname, searchParams: asked }: URL, parts: string[]): Target {
  if (/^player-widget\./i.test(hostname)) {
    const feed = parseUrl(
      `https://www.mixcloud.com${asked.get('feed')?.replace(/^https:\/\/[^/]+/, '')}`,
    )
    return feed ? readMixcloud(feed, feed.pathname.split('/').filter(Boolean)) : problem('no-video')
  }
  const [first = '', second = '', third] = parts
  if (first === 'live') return problem('live')
  if (MIXCLOUD_PAGES.test(first)) return problem('no-video')
  if (!second || second === 'uploads') return problem('channel')
  if (second === 'playlists') return problem(third ? 'playlist' : 'list')
  if (/^(favorites|followers|following|listens|posts|reposts|stream)$/.test(second))
    return problem('list')
  try {
    return video(decodeURIComponent(`${first}/${second}`), ON_MIXCLOUD)
  } catch {
    return problem('no-video')
  }
}

/** Sites with only sound. */
export const MUSIC_SITE_LINKS = {
  soundcloud: {
    hosts: /^((www|m|on|w|api|api-v2)\.)?soundcloud\.com$/,
    read: readSoundCloud,
    link: (id) => {
      if (id.startsWith('on.soundcloud.com/')) return `https://${id}`
      return `https://${/^tracks\/\d+$/.test(id) ? 'api.' : ''}soundcloud.com/${id}`
    },
  },
  bandcamp: {
    hosts: /^([a-z\d-]+\.)?bandcamp\.com$/,
    read: readBandcamp,
    link: (id) => `https://${id.replace('/', '.bandcamp.com/track/')}`,
  },
  mixcloud: {
    hosts: /^((www|m|beta|player-widget)\.)?mixcloud\.com$/,
    read: readMixcloud,
    link: (id) => `https://www.mixcloud.com/${encodeURI(id)}/`,
  },
} satisfies Record<string, SiteLinks>
