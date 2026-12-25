import { parseUrl } from './parse-url'

/** A list of videos that a link opens. */
export interface ListLink {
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
  return { id: `playlist:${id}`, url: `https://www.youtube.com/playlist?list=${id}` }
}

/** The list that a link opens. */
export function readListLink(text: string): ListLink | undefined {
  const url = parseUrl(text.trim())
  const opensList =
    url &&
    (url.pathname === '/playlist' || (url.pathname === '/watch' && !url.searchParams.get('v')))
  return opensList ? playlistIn(url) : undefined
}

/** The list in which the video of a link was opened. */
export function listBeside(text: string): ListLink | undefined {
  const url = parseUrl(text.trim())
  return url && !readListLink(text) ? playlistIn(url) : undefined
}
