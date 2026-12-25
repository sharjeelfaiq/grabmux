type LinkProblem =
  'empty' | 'not-a-link' | 'other-site' | 'playlist' | 'channel' | 'live' | 'no-video'

type LinkCheck =
  { ok: true; id: string; url: string } | { ok: false; problem: LinkProblem; message: string }

const MESSAGES: Record<LinkProblem, string> = {
  empty: 'Paste the link of a YouTube video or Short.',
  'not-a-link': 'This is not a link. Copy the address of a YouTube video or Short and paste it.',
  'other-site': 'This link is not from YouTube. Grabmux saves YouTube videos and Shorts only.',
  playlist: 'This link opens a playlist. Open one video from it and paste that link.',
  channel: 'This link opens a channel. Open one video from it and paste that link.',
  live: 'This link opens a live stream. Grabmux cannot save live streams.',
  'no-video': 'This YouTube link does not point to a video. Paste the link of one video or Short.',
}

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
])
const SHORT_HOSTS = new Set(['youtu.be', 'www.youtu.be'])
const HOST_NAME = /^[a-z0-9][a-z0-9-]*(\.[a-z0-9-]+)+$/i
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/

const reject = (problem: LinkProblem): LinkCheck => ({
  ok: false,
  problem,
  message: MESSAGES[problem],
})

/** Checks pasted text and turns every accepted form into the same watch link. */
export function checkVideoLink(text: string): LinkCheck {
  const input = text.trim()
  if (!input) return reject('empty')

  const url = parseUrl(input)
  if (!url) return reject('not-a-link')

  const host = url.hostname.toLowerCase()
  const [first = '', second = ''] = url.pathname.split('/').filter(Boolean)

  if (SHORT_HOSTS.has(host)) return accept(first)
  if (!YOUTUBE_HOSTS.has(host)) return reject('other-site')

  switch (first) {
    case 'watch': {
      const id = url.searchParams.get('v')
      if (!id && url.searchParams.has('list')) return reject('playlist')
      return accept(id ?? '')
    }
    case 'shorts':
      return accept(second)
    case 'playlist':
      return reject('playlist')
    case 'live':
      return reject('live')
    case 'channel':
    case 'c':
    case 'user':
      return reject('channel')
    default:
      return reject(first.startsWith('@') ? 'channel' : 'no-video')
  }
}

export const linkTo = (videoId: string): string => `https://www.youtube.com/watch?v=${videoId}`

function accept(id: string): LinkCheck {
  if (!VIDEO_ID.test(id)) return reject('no-video')
  return { ok: true, id, url: linkTo(id) }
}

/**
 * Reads an address such as grabmux://video/aqz-KE-bpKQ, which opens Grabmux from other programs.
 * Any website can open one, so it can only name a video. build/installer.nsh registers it.
 */
export function linkFromAddress(address: string): string | undefined {
  const id = /^grabmux:\/\/video\/(.+)$/.exec(address)?.[1]
  const check = accept(id ?? '')
  return check.ok ? check.url : undefined
}

function parseUrl(input: string): URL | undefined {
  if (/\s/.test(input)) return undefined
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(input)
  if (hasScheme && !/^https?:\/\//i.test(input)) return undefined
  try {
    const url = new URL(hasScheme ? input : `https://${input}`)
    return HOST_NAME.test(url.hostname) ? url : undefined
  } catch {
    return undefined
  }
}

/** More than this would keep the queue busy for many hours. */
export const MAX_LINKS = 100

export interface SeveralLinks {
  /** Each video once, in the order of the text. */
  links: string[]
  refused: { text: string; message: string }[]
  /** How many usable links there were beyond the limit. */
  leftOut: number
}

/** Reads a list with one link on each line. Null for one line, or when no line is a link. */
export function readSeveralLinks(text: string): SeveralLinks | null {
  const lines = text.split(/[\r\n]+/).flatMap((line) => line.trim() || [])
  const checks = lines.map((line) => ({ line, check: checkVideoLink(line) }))
  const isList = checks.some(({ check }) => check.ok || check.problem !== 'not-a-link')
  if (lines.length < 2 || !isList) return null
  const links = [...new Set(checks.flatMap(({ check }) => (check.ok ? check.url : [])))]
  return {
    links: links.slice(0, MAX_LINKS),
    refused: checks.flatMap(({ line, check }) =>
      check.ok ? [] : { text: line, message: check.message },
    ),
    leftOut: Math.max(0, links.length - MAX_LINKS),
  }
}
