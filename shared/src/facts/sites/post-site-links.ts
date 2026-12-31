import { problem, video, type SiteLinks, type Target } from './link-parts'

/** What a Share button makes. Only the site knows which video it means. */
const SHORT = /^[\w-]{4,60}$/

const PIN = /^\d{5,25}$/
const PINTEREST_PAGES =
  /^(|about|business|categories|explore|ideas|login|pin-builder|search|settings|today|videos)$/

function readPinterest({ hostname }: URL, [first = '', second]: string[]): Target {
  if (/pin\.it$/i.test(hostname)) return video(first, SHORT, 'pin.it/')
  // The title can come before the number.
  if (first === 'pin') return video(second?.split('--').at(-1), PIN)
  if (PINTEREST_PAGES.test(first)) return problem('no-video')
  return problem(second ? 'list' : 'channel')
}

const SPOTLIGHT = /^[\w-]{20,200}$/
const SNAPCHAT_PAGES = /^(|discover|download|explore|lens|map|p|spotlight|unlock|web)$/

function readSnapchat({ hostname }: URL, parts: string[]): Target {
  const [first = '', second] = parts
  if (/^t\./i.test(hostname)) return video(first, SHORT, 't.snapchat.com/')
  if (first === 't') return video(second, SHORT, 't/')
  const at = parts.indexOf('spotlight')
  if ((at === 0 || at === 1) && parts[at + 1]) return video(parts[at + 1], SPOTLIGHT)
  // The page of a person has only stories.
  return problem(SNAPCHAT_PAGES.test(first) ? 'no-video' : 'story')
}

/** LinkedIn has three kinds of numbers for the same post. */
const LINKEDIN_POST = /^(activity|ugcPost|share)\/\d{10,25}$/
const LINKEDIN_NAMES = /^(company|in|school|showcase)$/

function readLinkedIn({ hostname, pathname }: URL, parts: string[]): Target {
  const [first = '', second = ''] = parts
  // Behind such an address can be any page, but the Share button of the app makes them for posts too.
  if (/lnkd\.in$/i.test(hostname)) {
    return first === 'p' ? video(second, SHORT, 'lnkd.in/p/') : video(first, SHORT, 'lnkd.in/')
  }
  if (first === 'posts' || first === 'feed' || first === 'embed') {
    const [, kind, number] =
      /(?::|%3A|-)(activity|ugcPost|share)(?::|%3A|-)(\d+)/i.exec(pathname) ?? []
    return video(`${kind}/${number}`, LINKEDIN_POST)
  }
  if (first === 'learning') return problem('sold')
  if (first === 'events' || (first === 'video' && second === 'live')) return problem('live')
  return problem(LINKEDIN_NAMES.test(first) ? 'channel' : 'no-video')
}

/** The name of an account is a web address, or a number that stays when the name changes. */
const BLUESKY_POST = /^([a-z\d-]+(\.[a-z\d-]+)+|did:[a-z]+:[\w.:-]{5,100})\/[a-z\d]{5,20}$/

function readBluesky(_url: URL, [first = '', account = '', part, post]: string[]): Target {
  if (first !== 'profile' || !account) return problem('no-video')
  const name = account.replace(/%3A/gi, ':').toLowerCase()
  if (part === 'post') return video(`${name}/${post}`, BLUESKY_POST)
  return problem(part ? 'list' : 'channel')
}

const THREADS_POST = /^[\w-]{8,20}$/

function readThreads(_url: URL, [first = '', part, post]: string[]): Target {
  if (first === 't') return video(part, THREADS_POST)
  if (!first.startsWith('@')) return problem('no-video')
  return part === 'post' ? video(post, THREADS_POST) : problem('channel')
}

/** Sites with posts, whose videos are short. */
export const POST_SITE_LINKS = {
  pinterest: {
    // Many countries have an address of their own.
    hosts: /^([a-z]{2,3}\.)?pinterest\.([a-z]{2,3}|com?\.[a-z]{2})$|^pin\.it$/,
    read: readPinterest,
    link: (id) =>
      id.startsWith('pin.it/') ? `https://${id}` : `https://www.pinterest.com/pin/${id}/`,
  },
  snapchat: {
    hosts: /^((www|t|web|story)\.)?snapchat\.com$/,
    read: readSnapchat,
    link: (id) => {
      if (id.startsWith('t.snapchat.com/')) return `https://${id}`
      return `https://www.snapchat.com/${id.startsWith('t/') ? id : `spotlight/${id}`}`
    },
  },
  linkedin: {
    hosts: /^((www|m|[a-z]{2})\.)?linkedin\.com$|^lnkd\.in$/,
    read: readLinkedIn,
    link: (id) =>
      id.startsWith('lnkd.in/')
        ? `https://${id}`
        : `https://www.linkedin.com/feed/update/urn:li:${id.replace('/', ':')}`,
  },
  threads: {
    hosts: /^(www\.)?threads\.(com|net)$/,
    read: readThreads,
    link: (id) => `https://www.threads.com/t/${id}`,
  },
  bluesky: {
    hosts: /^bsky\.app$/,
    read: readBluesky,
    link: (id) => `https://bsky.app/profile/${id.replace('/', '/post/')}`,
  },
} satisfies Record<string, SiteLinks>
