import { parseUrl } from './parse-url'

/** A list of videos that a link opens. */
export interface ListLink {
  kind: 'playlist' | 'channel'
  /** With its kind, such as "playlist:PL...". */
  id: string
  /** Its shortest address, without the parts that tell who shared it. */
  url: string
}

const YOUTUBE = /^((www|m|music)\.)?youtube\.com$|^(www\.)?youtu\.be$/i
/** Playlists, all uploads of a channel, liked videos that are public, and albums. */
const PLAYLIST = /^(PL|UU|FL|OLAK5uy_|EC|SP)[\w-]{10,60}$/

function playlistIn(url: URL): ListLink | undefined {
  const id = url.searchParams.get('list')
  if (!id || !PLAYLIST.test(id) || !YOUTUBE.test(url.hostname)) return undefined
  return {
    kind: 'playlist',
    id: `playlist:${id}`,
    url: `https://www.youtube.com/playlist?list=${id}`,
  }
}

/** The parts of a channel that can hold something to save, in the order in which they are shown. */
export const CHANNEL_TABS = ['videos', 'shorts', 'streams', 'playlists'] as const
export type ChannelTab = (typeof CHANNEL_TABS)[number]

/** A handle can have letters of every language. */
const HANDLE = /^@[\p{L}\p{M}\p{N}_.\-\u00b7]{3,60}$/u
const CHANNEL_ID = /^UC[\w-]{22}$/
const OLD_NAME = /^[\p{L}\p{M}\p{N}_.-]{1,100}$/u

function channelIn({ hostname, pathname }: URL): ListLink | undefined {
  if (!YOUTUBE.test(hostname) || /youtu\.be$/i.test(hostname)) return undefined
  const [first = '', second = '', ...others] = namesIn(pathname)
  const isNamed =
    first === 'channel'
      ? CHANNEL_ID.test(second)
      : /^(c|user)$/.test(first) && OLD_NAME.test(second)
  if (!isNamed && !HANDLE.test(first)) return undefined
  const name = isNamed ? `${first}/${second}` : first
  const wanted = isNamed ? others[0] : second
  const tab = CHANNEL_TABS.find((one) => one === wanted)
  return channelLink(name, tab)
}

/** The names in a path as a person reads them. Nothing for a broken one. */
function namesIn(pathname: string): string[] {
  try {
    return decodeURIComponent(pathname).split('/').filter(Boolean)
  } catch {
    return []
  }
}

const channelLink = (name: string, tab?: ChannelTab): ListLink => {
  const path = [...name.split('/').map(encodeName), ...(tab ? [tab] : [])]
  return {
    kind: 'channel',
    id: `channel:${name}`,
    url: `https://www.youtube.com/${path.join('/')}`,
  }
}
const encodeName = (name: string) => encodeURIComponent(name).replace('%40', '@')

/** The address of one part of a channel, or of the channel itself. */
export const tabLink = ({ id }: ListLink, tab?: ChannelTab): string =>
  channelLink(id.slice('channel:'.length), tab).url

/** The part of a channel that its link names. */
export const tabIn = ({ kind, url }: ListLink): ChannelTab | undefined =>
  kind === 'channel' ? CHANNEL_TABS.find((tab) => url.endsWith(`/${tab}`)) : undefined

/** The list that a link opens. */
export function readListLink(text: string): ListLink | undefined {
  const url = parseUrl(text.trim())
  if (!url) return undefined
  const opensPlaylist =
    url.pathname === '/playlist' || (url.pathname === '/watch' && !url.searchParams.get('v'))
  return opensPlaylist ? playlistIn(url) : channelIn(url)
}

/** The list in which the video of a link was opened. */
export function listBeside(text: string): ListLink | undefined {
  const url = parseUrl(text.trim())
  return url && !readListLink(text) ? playlistIn(url) : undefined
}
