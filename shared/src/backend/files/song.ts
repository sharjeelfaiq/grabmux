import { z } from 'zod'
import { isMusic, type Site } from '@shared/facts/sites/sites'
import { MAX_SONG_TEXT, type Song } from '@shared/facts/files/song'
import type { ListPlace } from './list-folder'

const text = z.string().nullish().catch(null)
const songJson = z.object({
  track: text,
  artist: text,
  artists: z.array(z.string()).nullish().catch(null),
  album: text,
  track_number: z.number().int().positive().max(9999).nullish().catch(null),
  release_year: z.number().int().min(1000).max(9999).nullish().catch(null),
  release_date: text,
  categories: z.array(z.string()).nullish().catch(null),
})

export interface SongFacts extends Song {
  /** Its number on the album. */
  track: number | null
  /** The day or only the year, like 1987-11-12 or 1987. */
  releasedOn: string | null
}

interface About {
  title: string
  channel: string | null
  durationSeconds: number | null
}

/**
 * Who made a song and where it is from, as the site says it. YouTube also names the music that can be
 * heard in a video about something else, so there it has to be the song in the title.
 */
export function songIn(json: unknown, site: Site, about: About): SongFacts {
  const facts = songJson.safeParse(json).data
  const own = about.channel?.replace(/ - Topic$/, '') ?? ''
  const isSong = isMusic(site) || facts?.categories?.includes('Music') === true
  const usual = { ...splitTitle({ ...about, channel: own }, isSong), album: '' }
  const nothing = { track: null, releasedOn: null }
  // Mixcloud names there who can be heard in a mix.
  if (!facts || site === 'mixcloud') return clean({ ...usual, ...nothing })
  const isOther =
    site === 'youtube'
      ? !facts.track || !plain(about.title).includes(plain(facts.track))
      : site === 'tiktok' && /^original sound/i.test(facts.track ?? '')
  if (isOther) return clean({ ...usual, ...nothing })
  const artist = facts.artists?.join(', ') || facts.artist
  return clean({
    title:
      (site === 'youtube' && facts.track) ||
      (artist ? splitTitle({ ...about, channel: artist }, false).title : usual.title),
    artist: artist || usual.artist,
    album: facts.album ?? '',
    track: facts.track_number ?? null,
    releasedOn: dateOf(facts),
  })
}

function clean({ title, artist, album, ...others }: SongFacts): SongFacts {
  const short = (value: string) => value.trim().slice(0, MAX_SONG_TEXT).trim()
  return { title: short(title), artist: short(artist), album: short(album), ...others }
}

function dateOf({ release_date, release_year }: z.infer<typeof songJson>): string | null {
  const [, year, month, day] = /^(\d{4})(\d\d)(\d\d)$/.exec(release_date ?? '') ?? []
  return year ? `${year}-${month}-${day}` : (release_year?.toString() ?? null)
}

/** Only what is the same in every way of writing a name. */
const plain = (name: string): string =>
  name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')

const DASH = /\s+[-\u2013\u2014]\s+/
/** Longer ones are often mixes, concerts and music to relax. */
const LONGEST_SONG = 600
/** What is about the video and not about the song, like "(Official Video)". */
const ABOUT_VIDEO =
  /\s*[([](?:official|lyrics?|music video|audio|visuali[sz]er|hd|hq|4k|m\/?v)\b[^)\]]*[)\]]\s*$/i

/**
 * Splits "Artist - Song", but only if that is clear: the channel has the name of the artist, or it is
 * a piece of music that is as long as a song.
 */
function splitTitle(
  { title, channel, durationSeconds }: About,
  isSong: boolean,
): Pick<Song, 'title' | 'artist'> {
  const whole = { title, artist: channel ?? '' }
  const [first = '', second = '', ...others] = title.split(DASH)
  if (!plain(first) || !plain(second) || others.length > 0) return whole
  const name = plain(channel ?? '').replace(/(official|vevo|music)+$/, '')
  const isBy = (side: string) => name.length > 1 && plain(side).startsWith(name)
  const song = (side: string) => side.replace(ABOUT_VIDEO, '').replace(ABOUT_VIDEO, '') || side
  if (isBy(first)) return { artist: first, title: song(second) }
  if (isBy(second.replace(ABOUT_VIDEO, ''))) {
    return { artist: second.replace(ABOUT_VIDEO, ''), title: song(first) }
  }
  const isShort = durationSeconds !== null && durationSeconds <= LONGEST_SONG
  return isSong && isShort ? { artist: first, title: song(second) } : whole
}

/** The number of a song on its album. The site knows it better than the place in the list. */
export const trackOf = (
  song: Pick<SongFacts, 'track'> | undefined,
  place: ListPlace | undefined,
): number | null => (place?.album ? (song?.track ?? place.album.track) : (song?.track ?? null))
