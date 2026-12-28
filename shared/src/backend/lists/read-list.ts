import { z } from 'zod'
import type { JobLog } from '@platform/job-log'
import { runProgram } from '@platform/run-program'
import type { ListEntry } from '@shared/api'
import type { FailureKind } from '@shared/facts/problems/failures'
import { readListLink } from '@shared/facts/lists/list-link'
import {
  idOnSite,
  isKnown,
  isMusic,
  siteOf,
  SITES,
  videoIdFor,
  type KnownSite,
  type Site,
} from '@shared/facts/sites/sites'
import { isClips, MOST_CLIPS } from '@shared/facts/sites/stream-list-links'
import { checkVideoLink } from '@shared/facts/sites/video-link'
import type { Programs } from '@shared/backend/engines/programs'
import type { RunningProgram } from '@shared/backend/common/running'
import { dayOf } from '@shared/backend/video/parse-details'
import { listReadersFor } from '@shared/backend/video/readers'
import { commonArgs, isMessage, ytDlp } from '@shared/backend/downloads/yt-dlp'

const text = z.string().nullish()
const entrySchema = z.object({
  id: z.string(),
  title: text,
  duration: z.number().nullish(),
  upload_date: text,
  availability: text,
  live_status: text,
  is_live: z.boolean().nullish(),
  timestamp: z.number().nullish(),
  ie_key: text,
  url: text,
  channel: text,
  thumbnail: text,
  /** SoundCloud says there whether its set is an album. */
  album_type: text,
  thumbnails: z.array(z.object({ url: z.string(), width: z.number().nullish() })).nullish(),
})
const listSchema = z.object({
  title: text,
  channel: text,
  uploader: text,
  playlist_count: z.number().nullish(),
})

export interface ListFacts {
  title: string
  owner: string | null
  count: number | null
  isAlbum?: true
}

const ENTRY = 'video '
const LIST = 'list '
const FIELDS = Object.keys(entrySchema.shape)
const OF_LIST = Object.keys(listSchema.shape)
/** Each video tells the facts of its list too, because an answer about the list comes only at its end. */
const nameInEntry = (name: string) => (name.startsWith('playlist_') ? name : `playlist_${name}`)

/** The picture has to be good enough for a small place on a sharp screen. */
const PICTURE_WIDTH = 300

interface ReadEntry {
  entry: ListEntry
  /** Where its picture is, for the sites that the page does not ask itself. */
  picture: string | null
}

/** The sites whose lists yt-dlp reads, by its own names. */
const SITE_BY_KEY: Partial<Record<string, KnownSite>> = {
  TikTok: 'tiktok',
  Vimeo: 'vimeo',
  Dailymotion: 'dailymotion',
  TwitchVod: 'twitch',
  TwitchClips: 'twitch',
  KickVOD: 'kick',
  KickClip: 'kick',
  Soundcloud: 'soundcloud',
  Bandcamp: 'bandcamp',
  Mixcloud: 'mixcloud',
}
/** The sites with a list whose facts Grabmux has to complete, see name-lists.ts and music-lists.ts. */
const isCompleted = (site: Site): boolean =>
  isMusic(site) || /^(vimeo|dailymotion|twitch|kick)$/.test(site)

/** A video of Vimeo that is not listed has more than its number in its link. */
function nameOn(site: KnownSite, { id, url }: { id: string; url?: string | null }): string {
  const check = checkVideoLink(url ?? '')
  return check.ok && siteOf(check.id) === site ? check.id : videoIdFor(site, id)
}

function parseEntry(json: unknown): ReadEntry | undefined {
  const { data } = entrySchema.safeParse(json)
  if (!data) return undefined
  const { duration, thumbnails } = data
  const isList = data.ie_key === 'YoutubeTab'
  const list = isList ? readListLink(data.url ?? '') : undefined
  // Not one that Grabmux can open, such as a mix that YouTube makes for each person.
  if (isList && !list) return undefined
  const sizes = [...(thumbnails ?? [])].sort((a, b) => (a.width ?? 0) - (b.width ?? 0))
  const picture = sizes.find(({ width }) => (width ?? 0) >= PICTURE_WIDTH) ?? sizes.at(-1)
  const site = SITE_BY_KEY[data.ie_key ?? '']
  // Many videos of TikTok have no text. A single one gets this name from yt-dlp.
  const title = data.title || (site ? `${SITES[site]} video #${data.id}` : null)
  const address = picture?.url ?? data.thumbnail ?? null
  return {
    entry: {
      id: site ? nameOn(site, data) : data.id,
      title,
      durationSeconds: duration ?? null,
      publishedOn: dayOf(data.upload_date) ?? dayAt(data.timestamp),
      thumbnailUrl: site ? null : address,
      problem: problemOf({ ...data, title }),
      list: list?.url ?? null,
      channel: data.channel ?? null,
    },
    picture: site ? address : null,
  }
}

/** As yt-dlp counts it, whatever the time zone. */
const dayAt = (seconds: number | null | undefined): string | null =>
  seconds ? new Date(seconds * 1000).toISOString().slice(0, 10) : null

function problemOf(entry: z.infer<typeof entrySchema>): FailureKind | null {
  const { title, availability, live_status: live } = entry
  if (title === '[Private video]' || availability === 'private') return 'private'
  if (title === '[Deleted video]') return 'removed'
  // YouTube often names no reason, and then it does not give a title.
  if (!title) return 'unavailable'
  if (availability === 'needs_auth') return 'password'
  if (availability === 'premium_only' && /^(Bandcamp|Mixcloud)$/.test(entry.ie_key ?? '')) {
    return 'purchase'
  }
  if (availability === 'premium_only' && entry.ie_key === 'Soundcloud') return 'preview'
  if (availability === 'subscriber_only' || availability === 'premium_only') return 'members-only'
  if (live === 'is_live' || live === 'post_live' || entry.is_live) return 'live'
  return live === 'is_upcoming' ? 'upcoming' : null
}

function parseFacts(json: unknown, nameOf = (name: string) => name): ListFacts | undefined {
  const values = json as Record<string, unknown>
  const { data } = listSchema.safeParse(
    Object.fromEntries(OF_LIST.map((name) => [name, values[nameOf(name)]])),
  )
  return data?.title
    ? {
        // yt-dlp says which part of a person's page it is, and YouTube says that it is an album.
        title: data.title.replace(/ \((Tracks|uploads)\)$|^Album - /, ''),
        owner: data.channel ?? data.uploader ?? null,
        count: data.playlist_count ?? null,
      }
    : undefined
}

/** YouTube Music and Bandcamp have a kind of link for them. */
const isAlbumLink = (id: string): boolean => /^playlist:OLAK5uy_|^bandcamp:[^/]+\/album\//.test(id)
const isAlbumKind = (json: unknown): boolean =>
  /^(album|ep|single|compilation)$/.test(entrySchema.safeParse(json).data?.album_type ?? '')

interface ListReader {
  /** Before the first video, or at the end of an empty list. */
  onFacts: (facts: ListFacts) => void
  onEntry: (entry: ListEntry, picture: string | null) => void
}

/** What yt-dlp said when it could not read the list to its end. */
type ListEnd = { output: string } | undefined

const TAB = 'tab '

/** Asks yt-dlp which of these lists there are, without what is in them. */
export function readWhichExist(
  programs: Programs,
  links: string[],
  log: JobLog,
): { found: Promise<string[]>; stop: RunningProgram['stop'] } {
  const found: string[] = []
  const program = runProgram({
    ...ytDlp(programs),
    args: [
      ...commonArgs(programs, ''),
      ...listReadersFor('youtube'),
      '--simulate',
      '--yes-playlist',
      '--flat-playlist',
      '--playlist-items',
      '0',
      '--print',
      `playlist:${TAB}%(webpage_url)s`,
    ],
    links,
    timeLimitMs: 60_000,
    log,
    shouldLog: (_line, source) => source === 'stderr',
    onLine: (line, source) => {
      if (source === 'stdout' && line.startsWith(TAB)) found.push(line.slice(TAB.length))
    },
  })
  return { found: program.finished.then(() => found), stop: program.stop }
}

/** Asks yt-dlp which videos a list has. The videos themselves are not read. */
export function readList(
  programs: Programs,
  link: string,
  log: JobLog,
  { onFacts, onEntry }: ListReader,
  /** Only these of its places, like "21:40". */
  places?: string,
): { finished: Promise<ListEnd>; stop: RunningProgram['stop'] } {
  const messages: string[] = []
  const { id = '' } = readListLink(link) ?? {}
  const site = siteOf(id)
  const wanted = places ?? (isClips(id) ? `1:${MOST_CLIPS}` : undefined)
  let hasFacts = false
  let isEmpty = true
  /** These do not always name a list, so its link does. */
  const plain: ListFacts | undefined = isCompleted(site)
    ? { title: idOnSite(id).replace(/^\w+\//, ''), owner: null, count: null }
    : undefined
  let isAlbum = isAlbumLink(id)
  const tell = (facts = plain) => {
    if (!facts || hasFacts) return
    hasFacts = true
    onFacts({ ...facts, ...(isAlbum && { isAlbum }) })
  }
  const program = runProgram({
    ...ytDlp(programs),
    args: [
      // See isCompleted.
      ...commonArgs(programs, id, plain && programs.ytDlp.keep),
      ...(isKnown(site) ? listReadersFor(site) : []),
      // Printing at the end of a list would otherwise allow downloads.
      '--simulate',
      '--yes-playlist',
      '--flat-playlist',
      // Tells each video as soon as it is known, so that a long list appears in parts.
      '--lazy-playlist',
      ...(wanted ? ['--playlist-items', wanted] : []),
      // YouTube says "3 months ago" in lists, and yt-dlp counts back from today.
      '--extractor-args',
      'youtubetab:approximate_date',
      '--print',
      `${ENTRY}%(.{${[...FIELDS, ...OF_LIST.map(nameInEntry)].join(',')}})j`,
      '--print',
      `playlist:${LIST}%(.{${OF_LIST.join(',')}})j`,
    ],
    links: [link],
    timeLimitMs: 10 * 60_000,
    log,
    shouldLog: (_line, source) => source === 'stderr',
    onLine: (line, source) => {
      if (source === 'stderr') {
        if (isMessage(line)) messages.push(line)
        return
      }
      const json = parseLine(line)
      if (line.startsWith(LIST)) return tell(parseFacts(json))
      if (!line.startsWith(ENTRY)) return
      isAlbum ||= isAlbumKind(json)
      tell(parseFacts(json, nameInEntry))
      const read = parseEntry(json)
      if (!read) return
      isEmpty = false
      onEntry(read.entry, read.picture)
    },
  })
  const finished = program.finished.then(({ code, reason }) => {
    // TikTok answers like this when it does not want to show a collection to a guest.
    const isKeptBack = isEmpty && site === 'tiktok'
    if (code === 0 && hasFacts && !isKeptBack) return undefined
    if (reason === 'time-limit') messages.push('Reading the list took too long.')
    if (code === 0) {
      messages.push(
        isKeptBack ? 'TikTok named no videos.' : 'No readable video details in this list.',
      )
    }
    return { output: messages.join('\n') }
  })
  return { finished, stop: program.stop }
}

function parseLine(line: string): unknown {
  try {
    return JSON.parse(line.slice(line.indexOf(' ') + 1))
  } catch {
    return {}
  }
}
