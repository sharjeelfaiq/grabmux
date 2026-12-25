import { laterSite, linkOnSite, readSiteLink, type NotAVideo } from './site-links'
import { ALL_SITES, idOnSite, isStory, siteOf, SITES, videoIdFor, type Site } from './sites'

type LinkProblem = 'empty' | 'not-a-link' | 'other-site' | NotAVideo

type LinkCheck =
  | {
      ok: true
      /** The name of the video in Grabmux, see sites.ts. */
      id: string
      /** The shortest address of the video, without the parts that tell who shared it. */
      url: string
    }
  | { ok: false; problem: LinkProblem; message: string }

const HOST_NAME = /^[a-z0-9][a-z0-9-]*(\.[a-z0-9-]+)+$/i

const NOT_A_VIDEO: Record<NotAVideo, (site: string) => string> = {
  playlist: () => 'This link opens a playlist. Open one video from it and paste that link.',
  channel: (site) =>
    `This link opens a ${site === 'YouTube' ? 'channel' : 'profile or a page'}. Open one video from it and paste that link.`,
  live: () => 'This link opens a live stream. Grabmux cannot save live streams.',
  story: (site) => `This link opens a story. Grabmux cannot save stories of ${site}.`,
  drama: (site) =>
    `This link opens the page of a short drama. Grabmux cannot save from those pages of ${site} yet.`,
  'no-video': (site) =>
    `This ${site} link does not point to a video. Open the video and copy its own link.`,
}

const reject = (problem: LinkProblem, message: string): LinkCheck => ({
  ok: false,
  problem,
  message,
})

/** Checks pasted text and turns every accepted form into the same link. */
export function checkVideoLink(text: string): LinkCheck {
  const input = text.trim()
  if (!input) return reject('empty', 'Paste the link of a video.')

  const url = parseUrl(input)
  if (!url) {
    return reject('not-a-link', 'This is not a link. Copy the address of a video and paste it.')
  }
  const found = readSiteLink(url)
  if (!found) {
    const later = laterSite(url)
    const message = later
      ? `Grabmux cannot save from ${later} yet. It saves videos from ${ALL_SITES}.`
      : `This link is from another site. Grabmux saves videos from ${ALL_SITES}.`
    return reject('other-site', message)
  }
  const { site, target } = found
  if ('problem' in target) {
    return reject(target.problem, NOT_A_VIDEO[target.problem](SITES[site]))
  }
  return accept(site, target.id)
}

const accept = (site: Site, id: string): LinkCheck => ({
  ok: true,
  id: videoIdFor(site, id),
  url: linkOnSite(site, id),
})

/**
 * The address of a video that checkVideoLink or yt-dlp has named. For one of several videos in a
 * post, this is the link of the post.
 */
export const linkTo = (videoId: string): string =>
  linkOnSite(siteOf(videoId), idOnSite(videoId).replace(/#\d+$/, ''))

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/

/** Longer than any link of a video that a Share button makes. */
const LONGEST_ADDRESS = 2000
const OPEN = 'grabmux://open/'

/** The address that opens Grabmux with the video of this link, which checkVideoLink made. */
export const addressOf = (link: string): string => OPEN + encodeURIComponent(link)

/**
 * Reads an address that opens Grabmux from other programs. Any website can open one, so it can only
 * name a video. build/installer.nsh registers it. There are two forms:
 * - grabmux://video/aqz-KE-bpKQ names a video of YouTube.
 * - grabmux://open/https%3A%2F%2Fwww.tiktok.com%2F... holds the link of a video of any site. It has to
 *   pass the same check as a pasted link, and only the clean link that the check makes is used.
 */
export function linkFromAddress(address: string): string | undefined {
  if (address.length > LONGEST_ADDRESS) return undefined
  const id = /^grabmux:\/\/video\/(.+)$/.exec(address)?.[1]
  if (id) return YOUTUBE_ID.test(id) ? linkTo(id) : undefined
  const encoded = /^grabmux:\/\/open\/(https%3A%2F%2F[\w%.~!*'()-]+)$/i.exec(address)?.[1]
  if (!encoded) return undefined
  try {
    const check = checkVideoLink(decodeURIComponent(encoded))
    return check.ok ? check.url : undefined
  } catch {
    return undefined
  }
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

/** Before the first story, the user is told who may see it. A list goes to the queue without that. */
function checkInList(line: string): LinkCheck {
  const check = checkVideoLink(line)
  return check.ok && isStory(check.id)
    ? reject('story', 'This link opens a story. Paste it on its own.')
    : check
}

/** Reads a list with one link on each line. Null for one line, or when no line is a link. */
export function readSeveralLinks(text: string): SeveralLinks | null {
  const lines = text.split(/[\r\n]+/).flatMap((line) => line.trim() || [])
  const checks = lines.map((line) => ({ line, check: checkInList(line) }))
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
