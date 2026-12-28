import { LIVE_PAGE } from '@shared/facts/sites/live-page'
import { parseUrl } from '@shared/facts/sites/parse-url'
import { musicListIn } from '@shared/facts/sites/music-list-links'
import { readSiteLink } from '@shared/facts/sites/site-links'
import { kickListIn, twitchListIn } from '@shared/facts/sites/stream-list-links'

/** A list of videos that a link opens. */
export interface ListLink {
  /** The word that its site uses, or one that fits. TikTok has profiles and collections. */
  kind: 'playlist' | 'channel' | 'profile' | 'collection'
  /** Such as "playlist:PL...". For other sites than YouTube it begins with the site, see sites.ts. */
  id: string
  /** Its shortest address, without the parts that tell who shared it. */
  url: string
}

/** Whether the newest video comes first. */
export const isByDate = (kind: ListLink['kind']): boolean =>
  kind === 'channel' || kind === 'profile'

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
    return pathname.split('/').filter(Boolean).map(decodeURIComponent)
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

const TIKTOK = /^((www|m)\.)?tiktok\.com$/i
const ACCOUNT = /^@[\w.-]{1,40}$/

function tikTokListIn({ pathname }: URL): ListLink | undefined {
  const [account = '', part, name = '', ...others] = namesIn(pathname)
  if (!ACCOUNT.test(account) || others.length > 0) return undefined
  const url = `https://www.tiktok.com/${account}`
  if (!part || `/${part}` === LIVE_PAGE) return { kind: 'profile', id: `tiktok:${account}`, url }
  const [, number] = (part === 'collection' && /.-(\d{5,25})$/.exec(name)) || []
  if (!number) return undefined
  return {
    kind: 'collection',
    id: `tiktok:collection/${number}`,
    url: `${url}/collection/${encodeURIComponent(name)}`,
  }
}

/** Who made a collection, and what it is called. Both are only in its link. */
export function namesOfCollection({ url }: ListLink): { owner: string; title: string } {
  const [owner = '', , name = ''] = namesIn(new URL(url).pathname)
  return { owner, title: name.replace(/-\d+$/, '') }
}

const VIMEO = /^(www\.)?vimeo\.com$/i
const TWITCH = /^((www|go|m)\.)?twitch\.tv$/i
const KICK = /^(www\.)?kick\.com$/i
const DAILYMOTION = /^((www|touch)\.)?dailymotion\.[a-z]{2,3}$/i
const LIST_NAME = /^[\w.-]{1,100}$/

/** What the people of Vimeo collect: channels, groups and showcases, which were albums before. */
function vimeoListIn(url: URL): ListLink | undefined {
  const [first = '', second = '', third, ...others] = namesIn(url.pathname)
  if (others.length > 0 || !isListPage(url)) return undefined
  if (/^(channels|groups|album|showcase)$/.test(first)) {
    if (!LIST_NAME.test(second) || (third && third !== 'videos')) return undefined
    const name = `${first === 'album' ? 'showcase' : first}/${second}`
    return { kind: 'collection', id: `vimeo:${name}`, url: `https://vimeo.com/${name}` }
  }
  if (!LIST_NAME.test(first) || third || (second && second !== 'videos')) return undefined
  return { kind: 'profile', id: `vimeo:${first}`, url: `https://vimeo.com/${first}/videos` }
}

function dailymotionListIn(url: URL): ListLink | undefined {
  const names = namesIn(url.pathname)
  const [first = '', second = ''] = names
  if (first === 'playlist') {
    const id = /^x[0-9a-z]{3,20}(?=_|$)/i.exec(second)?.[0]
    return id === undefined
      ? undefined
      : {
          kind: 'playlist',
          id: `dailymotion:playlist/${id}`,
          url: `https://www.dailymotion.com/playlist/${id}`,
        }
  }
  const [name = '', part, ...others] = first === 'user' ? names.slice(1) : names
  const isPage = !part || (part === 'videos' && others.length === 0)
  if (!LIST_NAME.test(name) || !isPage || !isListPage(url)) return undefined
  return {
    kind: 'profile',
    id: `dailymotion:${name}`,
    url: `https://www.dailymotion.com/user/${name}`,
  }
}

/** Only the site's own addresses are neither a video nor a list. */
function isListPage(url: URL): boolean {
  const target = readSiteLink(url)?.target
  if (!target) return false
  // The page of a channel is that of its stream too.
  return 'id' in target
    ? target.id.endsWith(LIVE_PAGE)
    : /^(playlist|channel)$/.test(target.problem)
}

/** The list that a link opens. */
export function readListLink(text: string): ListLink | undefined {
  const url = parseUrl(text.trim())
  if (!url) return undefined
  if (TIKTOK.test(url.hostname)) return tikTokListIn(url)
  if (VIMEO.test(url.hostname)) return vimeoListIn(url)
  if (DAILYMOTION.test(url.hostname)) return dailymotionListIn(url)
  const names = namesIn(url.pathname)
  if (TWITCH.test(url.hostname)) return isListPage(url) ? twitchListIn(url, names) : undefined
  if (KICK.test(url.hostname)) return isListPage(url) ? kickListIn(names) : undefined
  const music = musicListIn(url, names)
  if (music) return music
  const opensPlaylist =
    url.pathname === '/playlist' || (url.pathname === '/watch' && !url.searchParams.get('v'))
  return opensPlaylist ? playlistIn(url) : channelIn(url)
}

/** The list in which the video of a link was opened. */
export function listBeside(text: string): ListLink | undefined {
  const url = parseUrl(text.trim())
  return url && !readListLink(text) ? playlistIn(url) : undefined
}
