import { inWordsOf } from '@shared/common/count-videos'
import { listBeside, readListLink } from '@shared/facts/lists/list-link'
import { parseUrl } from './parse-url'
import type { NotAVideo } from './link-parts'
import { startIn, withStart } from './link-time'
import { laterSite, linkOnSite, readSiteLink } from './site-links'
import {
  ALL_SITES,
  idOnSite,
  isKnown,
  isStory,
  siteOf,
  SITES,
  videoIdFor,
  type KnownSite,
} from './sites'

type LinkProblem = 'empty' | 'not-a-link' | 'other-site' | NotAVideo

export type LinkCheck =
  | {
      ok: true
      /** The name of the video in Grabmux, see sites.ts. */
      id: string
      /** The shortest address of the video, without the parts that tell who shared it. */
      url: string
    }
  | { ok: false; problem: LinkProblem; message: string }

/** For lists that yt-dlp does not know, or whose code does not work any more. */
const notRead = (list: string, site: string) =>
  `This link opens ${list}. Grabmux cannot read such lists of ${site} at the moment. Single videos work: open one and paste its link.`

const NOT_A_VIDEO: Record<NotAVideo, (site: string) => string> = {
  playlist: (site) =>
    site === 'YouTube'
      ? 'This link opens a playlist. Open one video from it and paste that link.'
      : notRead('a playlist', site),
  channel: (site) =>
    site === 'YouTube'
      ? 'This link opens a channel. Open one video from it and paste that link.'
      : notRead('a profile or a page', site),
  list: (site) => notRead('a list of videos, such as those with one sound or tag', site),
  live: (site) =>
    `This link opens a live stream. Grabmux cannot record streams of ${site}. When it has ended, paste the link of its recording.`,
  story: (site) => `This link opens a story. Grabmux cannot save stories of ${site}.`,
  drama: (site) =>
    `This link opens the page of a short drama. Grabmux cannot save from those pages of ${site} yet.`,
  sold: (site) =>
    `This link opens something that ${site} sells or rents. Grabmux saves only videos that everyone can watch for free.`,
  private: (site) =>
    `This is the private link of a video on ${site}. Grabmux saves only public videos.`,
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
      ? `Grabmux cannot save from ${later} yet. It saves videos and sound from ${ALL_SITES}.`
      : `This link is from another site. Grabmux saves videos and sound from ${ALL_SITES}.`
    return reject('other-site', message)
  }
  const { site, target } = found
  if ('problem' in target) {
    return reject(target.problem, inWordsOf(site, NOT_A_VIDEO[target.problem](SITES[site])))
  }
  return accept(site, target.id)
}

const accept = (site: KnownSite, id: string): LinkCheck => ({
  ok: true,
  id: videoIdFor(site, id),
  url: linkOnSite(site, id),
})

/**
 * What Grabmux opens for a link: a list, or a video together with the list in which it was opened.
 * Nothing for every other text.
 */
export function cleanLink(text: string): string | undefined {
  const check = checkVideoLink(text)
  if (!check.ok) return readListLink(text)?.url
  const list = listBeside(text)
  const link = list ? `${check.url}&${new URL(list.url).searchParams}` : check.url
  return withStart(link, startIn(text))
}

/**
 * The address of a video that checkVideoLink or yt-dlp has named. For one of several videos in a
 * post, this is the link of the post.
 */
export function linkTo(videoId: string): string {
  const site = siteOf(videoId)
  const id = idOnSite(videoId).replace(/#\d+$/, '')
  return isKnown(site) ? linkOnSite(site, id) : `https://${id}`
}

/** Longer than any link of a video that a Share button makes. */
const LONGEST_ADDRESS = 2000
const OPEN = 'grabmux://open/'

/** The address that opens Grabmux with the video of this link, which checkVideoLink made. */
export const addressOf = (link: string): string => OPEN + encodeURIComponent(link)

/**
 * Reads an address that opens Grabmux from other programs. Any website can open one, so it can only
 * name a video. build/installer.nsh registers it. There are two forms:
 * - grabmux://video/aqz-KE-bpKQ names a video of YouTube. ?t=90 behind it is a start time.
 * - grabmux://open/https%3A%2F%2Fwww.tiktok.com%2F... holds the link of a video of any site. It has to
 *   pass the same check as a pasted link, and only the clean link that the check makes is used.
 */
export function linkFromAddress(address: string): string | undefined {
  if (address.length > LONGEST_ADDRESS) return undefined
  const [, id, time] = /^grabmux:\/\/video\/([\w-]{11})(\?t=[\w.]{1,12})?$/.exec(address) ?? []
  if (id) return cleanLink(linkTo(id) + (time ?? '').replace('?', '&'))
  const encoded = /^grabmux:\/\/open\/(https%3A%2F%2F[\w%.~!*'()-]+)$/i.exec(address)?.[1]
  if (!encoded) return undefined
  try {
    return cleanLink(decodeURIComponent(encoded))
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
  /** Only for links from a file: the name of their group, and how many links it had again. */
  file?: { name: string; repeated: number }
}

/** Before the first story, the user is told who may see it. A list goes to the queue without that. */
export function checkInList(line: string): LinkCheck {
  const check = checkVideoLink(line)
  const list = readListLink(line)
  if (list) return reject('playlist', `This link opens a ${list.kind}. Paste it on its own.`)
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
