import type { Site } from './sites'

export type NotAVideo = 'playlist' | 'channel' | 'list' | 'live' | 'story' | 'drama' | 'no-video'
/** What a link of a site points to: a video, by the name that linkOnSite understands, or not. */
type Target = { id: string } | { problem: NotAVideo }

interface SiteLinks {
  hosts: RegExp
  read: (url: URL, parts: string[]) => Target
  /** The address of a video. It never has the parts that tell the site who shared a link. */
  link: (id: string) => string
}

const problem = (problem: NotAVideo): Target => ({ problem })
const video = (id: string | null | undefined, form: RegExp, prefix = ''): Target =>
  id && form.test(id) ? { id: prefix + id } : problem('no-video')

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/
const NUMBER = /^\d{5,25}$/
/** What a site makes for sharing. Only the site knows which video it means. */
const SHORT = /^[\w-]{4,60}$/
const NAME = /^[\w.-]{1,80}$/

function readYouTube(url: URL, [first = '', second = '']: string[]): Target {
  if (/youtu\.be$/i.test(url.hostname)) return video(first, YOUTUBE_ID)
  switch (first) {
    case 'watch': {
      const id = url.searchParams.get('v')
      return !id && url.searchParams.has('list') ? problem('playlist') : video(id, YOUTUBE_ID)
    }
    case 'shorts':
      return video(second, YOUTUBE_ID)
    case 'playlist':
      return problem('playlist')
    case 'live':
      return problem('live')
    case 'channel':
    case 'c':
    case 'user':
      return problem('channel')
    default:
      return problem(first.startsWith('@') ? 'channel' : 'no-video')
  }
}

function readTikTok(url: URL, parts: string[]): Target {
  const [first = '', second, third] = parts
  const [kind] = /^v[mt](?=\.)/i.exec(url.hostname) ?? []
  // The app makes such links when a video is shared.
  if (kind)
    return first === 't'
      ? video(second, SHORT, 't/')
      : video(first, SHORT, `${kind.toLowerCase()}/`)
  if (first === 't') return video(second, SHORT, 't/')
  if (first === 'share') return video(third, NUMBER)
  if (first === 'embed') return video(parts.at(-1), NUMBER)
  if (first === 'v') return video(second?.replace(/\.html$/, ''), NUMBER)
  if (first === 'shortdrama') return problem('drama')
  // The videos with one sound, one effect or one tag.
  if (first === 'music' || first === 'sticker' || first === 'tag') return problem('list')
  if (!first.startsWith('@')) return problem('no-video')
  if (second === 'video' || second === 'photo') return video(third, NUMBER)
  if (second === 'live') return problem('live')
  return problem(second === 'playlist' || second === 'collection' ? 'playlist' : 'channel')
}

const FACEBOOK_POST = /^(pfbid\w{20,100}|\d{5,25})$/

function readFacebook(url: URL, parts: string[]): Target {
  const [first = '', second = '', third] = parts
  const { searchParams: asked, hostname } = url
  if (/fb\.watch$/i.test(hostname)) return video(first, SHORT, 'fb.watch/')
  const post = (owner: string | null, id: string | null | undefined, group = '') =>
    owner && NAME.test(owner)
      ? video(id, FACEBOOK_POST, `${group}${owner}/posts/`)
      : problem('no-video')
  switch (first) {
    case 'reel':
      return video(second, NUMBER)
    case 'watch':
    case 'video.php':
      return video(asked.get('v'), NUMBER)
    case 'video':
      return video(asked.get('v') ?? asked.get('video_id'), NUMBER)
    case 'story.php':
    case 'permalink.php':
      return post(asked.get('id'), asked.get('story_fbid'))
    case 'groups':
      return third === 'posts' || third === 'permalink'
        ? post(second, parts.at(-1), 'groups/')
        : problem('channel')
    case 'share':
      return /^[vrp]$/.test(second) && third
        ? video(third, SHORT, `share/${second}/`)
        : video(second, SHORT, 'share/')
    case 'stories':
      return problem('story')
    case 'playlist':
      return problem('playlist')
    case 'photo':
    case 'photo.php':
    case 'events':
    case 'marketplace':
    case '':
      return problem('no-video')
  }
  if (second === 'videos') return third ? video(parts.at(-1), NUMBER) : problem('channel')
  if (second === 'posts') return post(first, parts.at(-1))
  return problem(second === 'live' ? 'live' : 'channel')
}

const INSTAGRAM_ID = /^[\w-]{5,60}$/

/** Of an account, one story of it, or a highlight. */
function readStory([account = '', number]: (string | undefined)[]): Target {
  if (account === 'highlights') return video(number, NUMBER, 'stories/highlights/')
  if (!/^[\w.]{1,30}$/.test(account)) return problem('story')
  return number ? video(number, NUMBER, `stories/${account}/`) : { id: `stories/${account}` }
}

function highlightIn(packed: string): string | undefined {
  try {
    return /^highlight:(\d+)$/.exec(atob(packed))?.[1]
  } catch {
    return undefined
  }
}

function readInstagram(_url: URL, parts: string[]): Target {
  const [first = '', second = '', third] = parts
  if (first === 'share') {
    return third ? video(third, SHORT, `share/${second}/`) : video(second, SHORT, 'share/')
  }
  if (first === 'stories') return readStory(parts.slice(1))
  // The Share button of a highlight packs its number into letters.
  if (first === 's') return readStory(['highlights', highlightIn(second)])
  // The name of the account can come first.
  const at = parts.findIndex((part) => /^(p|tv|reels?)$/.test(part))
  // Such pages list the videos with one sound or tag.
  if (parts[at + 1] === 'audio' || (first === 'explore' && second === 'tags')) {
    return problem('list')
  }
  if (at === 0 || at === 1) return video(parts[at + 1], INSTAGRAM_ID)
  return problem(first && first !== 'explore' ? 'channel' : 'no-video')
}

const LINKS: Record<Site, SiteLinks> = {
  youtube: {
    hosts: /^((www|m|music)\.)?youtube\.com$|^(www\.)?youtu\.be$/,
    read: readYouTube,
    link: (id) => `https://www.youtube.com/watch?v=${id}`,
  },
  tiktok: {
    hosts: /^((www|m|vm|vt)\.)?tiktok\.com$/,
    read: readTikTok,
    link: (id) => {
      const [kind, short] = id.split('/')
      if (!short) return `https://www.tiktok.com/@/video/${id}`
      return kind === 't'
        ? `https://www.tiktok.com/t/${short}/`
        : `https://${kind}.tiktok.com/${short}/`
    },
  },
  facebook: {
    // Some languages have an address of their own.
    hosts: /^((www|m|web|mbasic|touch|[a-z]{2}-[a-z]{2})\.)?facebook\.com$|^(www\.)?fb\.watch$/,
    read: readFacebook,
    link: (id) => {
      if (NUMBER.test(id)) return `https://www.facebook.com/watch/?v=${id}`
      return id.startsWith('fb.watch/') ? `https://${id}/` : `https://www.facebook.com/${id}/`
    },
  },
  instagram: {
    hosts: /^(www\.)?(instagram\.com|instagr\.am)$/,
    read: readInstagram,
    link: (id) => `https://www.instagram.com/${id.includes('/') ? id : `p/${id}`}/`,
  },
}

/** What a link points to, if it belongs to one of the sites. */
export function readSiteLink(url: URL): { site: Site; target: Target } | undefined {
  const host = url.hostname.toLowerCase()
  for (const [site, { hosts, read }] of Object.entries(LINKS) as [Site, SiteLinks][]) {
    if (hosts.test(host))
      return { site, target: read(url, url.pathname.split('/').filter(Boolean)) }
  }
  return undefined
}

export const linkOnSite = (site: Site, id: string): string => LINKS[site].link(id)

/** Sites that many people ask for. Their links get an answer of their own. */
const LATER: [name: string, hosts: RegExp][] = [
  ['X', /(^|\.)(x|twitter)\.com$/],
  ['Vimeo', /(^|\.)vimeo\.com$/],
  ['Reddit', /(^|\.)(reddit\.com|redd\.it)$/],
  ['Dailymotion', /(^|\.)(dailymotion\.com|dai\.ly)$/],
  ['Pinterest', /(^|\.)(pinterest\.[a-z.]+|pin\.it)$/],
  ['Snapchat', /(^|\.)snapchat\.com$/],
  ['Twitch', /(^|\.)twitch\.tv$/],
  ['Threads', /(^|\.)threads\.(net|com)$/],
  ['LinkedIn', /(^|\.)(linkedin\.com|lnkd\.in)$/],
]
export const laterSite = (url: URL): string | undefined =>
  LATER.find(([, hosts]) => hosts.test(url.hostname.toLowerCase()))?.[0]
