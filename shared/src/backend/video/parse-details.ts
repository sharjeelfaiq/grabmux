import { z } from 'zod'
import { withCaptionsApart } from '@shared/backend/sites/dailymotion'
import {
  listSubtitles,
  listTranslations,
  subtitlesSchema,
} from '@shared/backend/text/list-subtitles'
import { chaptersOf, chaptersSchema, type Chapter } from '@shared/backend/files/chapters'
import type { Failure, FailureKind } from '@shared/facts/problems/failures'
import { isKnown, isMusic, partFor, videoIdFor, type Site } from '@shared/facts/sites/sites'
import type { SubtitleTrack } from '@shared/facts/text/subtitles'
import { usableFormats } from './site-formats'
import { complete, recordable, withLiveNames } from '@shared/backend/live/live-streams'
import { listBehind, problemOfTrack, withTrackFacts } from '@shared/backend/sites/music'
import { coversOf, pictureOf } from '@shared/backend/files/pictures'
import { problemOfPost, withPostNames } from '@shared/backend/sites/post-names'
import { postSchema } from '@shared/backend/sites/post-schema'
import { withStoryNames } from '@shared/backend/sites/stories'
import { storyPhoto } from '@shared/backend/sites/story-photo'
import { songIn, type SongFacts } from '@shared/backend/files/song'
import { withStreamNames } from './streams'
import { isPostSite, withPostLink } from '@shared/backend/sites/social-posts'
import { knownBehind, withPageName } from '@shared/backend/sites/untested-page'
import { withVimeoFacts } from '@shared/backend/sites/vimeo'

const formatSchema = z.object({
  format_id: z.string(),
  ext: z.string(),
  /** How it is downloaded. */
  protocol: z.string().nullish(),
  width: z.number().nullish(),
  height: z.number().nullish(),
  fps: z.number().nullish(),
  vcodec: z.string().nullish(),
  acodec: z.string().nullish(),
  audio_channels: z.number().nullish(),
  tbr: z.number().nullish(),
  filesize: z.number().nullish(),
  filesize_approx: z.number().nullish(),
  dynamic_range: z.string().nullish(),
  language: z.string().nullish(),
  language_preference: z.number().nullish(),
  format_note: z.string().nullish(),
  /** True, or 'maybe' if yt-dlp is not sure. */
  has_drm: z.union([z.boolean(), z.string()]).nullish(),
})
export type VideoFormat = z.infer<typeof formatSchema>

const detailsSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  channel: z.string().nullish(),
  uploader: z.string().nullish(),
  duration: z.number().nullish(),
  upload_date: z.string().nullish().catch(null),
  thumbnail: z.string().nullish(),
  thumbnails: z
    .array(z.object({ url: z.string(), width: z.number().nullish(), height: z.number().nullish() }))
    .nullish()
    .catch(null),
  live_status: z.string().nullish(),
  age_limit: z.number().nullish().catch(null),
  availability: z.string().nullish(),
  formats: z.array(formatSchema).default([]),
  /** yt-dlp has already left out streams that are certainly protected. */
  _has_drm: z.boolean().nullish().catch(null),
  chapters: chaptersSchema,
  subtitles: subtitlesSchema,
  automatic_captions: subtitlesSchema,
  /** From engines/clips.ts. */
  grabmux_clip: z.object({ id: z.string(), start: z.number(), end: z.number() }).nullish(),
  /** From engines/say-public.ts. */
  grabmux_photo: z.literal(true).nullish(),
})

export interface VideoDetails {
  /** With the site, see sites.ts. */
  id: string
  title: string
  channel: string | null
  /** The day it was published, like 2026-12-25. */
  publishedOn: string | null
  durationSeconds: number | null
  /** Its picture, in a size that is good for the lists. */
  thumbnailUrl: string | null
  /** The same in the size that the site itself shows, for the cover of the file. */
  coverUrls: string[]
  /** Formats with video or audio that are not DRM-protected. */
  formats: VideoFormat[]
  /** YouTube also has protected formats, which are not in the list. */
  isPartlyProtected: boolean
  /** YouTube offers only a low quality, and yt-dlp says that it may be holding back better ones. */
  isHeldBack: boolean
  /** Real subtitles first, then automatic captions. */
  subtitles: SubtitleTrack[]
  /** YouTube makes these from its automatic captions when they are asked for. */
  translations: SubtitleTrack[]
  chapters: Chapter[]
  /** For a sound file. A stream has none. */
  song?: SongFacts
  /** It is a stream that is still running. */
  isLive?: true
  /** It is a photo of a story. coverUrls has its address, and it has no formats. */
  isPhoto?: true
  /** The link was that of a clip, which is this part of this video. */
  clip?: { id: string; start: number; end: number }
}

type NotSupportedReason = Extract<
  FailureKind,
  | 'live'
  | 'upcoming'
  | 'drm'
  | 'private'
  | 'members-only'
  | 'purchase'
  | 'preview'
  | 'no-video'
  | 'not-public'
  | 'elsewhere'
  | 'unavailable'
  | 'age-check'
>

export interface ReadVideo {
  details: VideoDetails
  /** Passed back to yt-dlp, so YouTube is asked only once per video. */
  infoJson: string
}

/** What a post has beside its first video. */
export interface Post {
  /** All of them, also the first one. */
  videos: ReadVideo[]
  photos: number
  /** The page has more videos than these. */
  hasMore?: true
}

export type DetailsResult =
  | ({
      status: 'ok'
      post?: Post
      /** The site says that everyone can see it. It is asked only when someone is signed in. */
      isPublic?: boolean
    } & ReadVideo)
  | {
      status: 'not-supported'
      reason: NotSupportedReason
      planned?: Failure['planned']
      /** A short link led to this list. */
      list?: string
    }
  | { status: 'failed'; output: string }

const RESTRICTED: Partial<Record<string, NotSupportedReason>> = {
  private: 'private',
  subscriber_only: 'members-only',
  premium_only: 'purchase',
}

/**
 * Reads the JSON that yt-dlp prints for one video, or for a post. A video of a site that nobody tested
 * is named by its link.
 */
export function parseDetails(json: string, site: Site = 'youtube', name = ''): DetailsResult {
  let value: unknown
  try {
    value = JSON.parse(json)
  } catch {
    return { status: 'failed', output: 'yt-dlp did not return readable video details.' }
  }
  // A single story that is neither a video nor a photo.
  if (value === null && site === 'instagram') return { status: 'not-supported', reason: 'no-video' }
  const list = isKnown(site) ? isMusic(site) && listBehind(value) : knownBehind(value)
  if (list) return { status: 'not-supported', reason: 'elsewhere', list }
  const problem = isMusic(site) ? problemOfTrack(value) : problemOfPost(value, site)
  if (problem) return { status: 'not-supported', reason: problem }
  const named = isKnown(site) ? withOwnNames(value, site) : withPageName(value, name)
  const post = postSchema.safeParse(named)
  return post.success
    ? parsePost(post.data, site)
    : parseVideo(named, named === value ? json : undefined, site)
}

/** What yt-dlp says about a video, in the words that Grabmux has for every site. */
function withOwnNames(value: unknown, site: Site): unknown {
  if (site === 'vimeo') return withVimeoFacts(value)
  if (site === 'dailymotion') return withCaptionsApart(value)
  if (site === 'twitch' || site === 'kick') return withLiveNames(withStreamNames(value), site)
  if (isPostSite(site)) return withPostLink(value)
  if (isMusic(site)) return withTrackFacts(value)
  return withLiveNames(withPostNames(withStoryNames(value), site), site)
}

/** A post can have several parts. Those with a video are videos, and the others are photos. */
function parsePost(
  { id, entries, availability, playlist_count: all }: z.infer<typeof postSchema>,
  site: Site,
): DetailsResult {
  if (availability === 'private') return { status: 'not-supported', reason: 'private' }
  const isPublic = availability === 'public'
  const count = entries.filter((entry) => entry !== null).length
  if (count === 0) return { status: 'not-supported', reason: 'no-video' }
  const isOfStory = id.startsWith('stories/')
  const read = entries.flatMap((entry, index) => {
    // Of a post, only the whole has an address of its own.
    const name = isOfStory ? entry?.id : count === 1 ? id : partFor(id, index + 1)
    return entry ? [parseVideo({ ...entry, id: name }, undefined, site)] : []
  })
  const videos = read.flatMap((result) => (result.status === 'ok' ? [result] : []))
  const [first] = videos
  if (!first) return read[0]!
  // What is empty on a page of another site can be anything.
  const photos = isKnown(site) ? entries.length - count : 0
  if (videos.length === 1 && photos === 0) return { ...first, isPublic }
  const hasMore = !isKnown(site) && (all ?? 0) > entries.length
  return {
    ...first,
    isPublic,
    post: {
      videos: videos.map(({ details, infoJson }) => ({ details, infoJson })),
      photos,
      ...(hasMore && { hasMore }),
    },
  }
}

/** Without its JSON as yt-dlp wrote it, that is made again. */
function parseVideo(value: unknown, json: string | undefined, site: Site): DetailsResult {
  const parsed = detailsSchema.safeParse(value)
  if (!parsed.success) {
    return {
      status: 'failed',
      output: `yt-dlp returned unexpected video details.\n${z.prettifyError(parsed.error)}`,
    }
  }
  const video = parsed.data

  // Someone signed in may be shown videos that are not public. Those stay out of scope.
  const restricted = RESTRICTED[video.availability ?? '']
  if (restricted) return { status: 'not-supported', reason: restricted }

  // Whether the user may watch it is for the site to say, and here nobody is signed in.
  if (!isKnown(site) && (video.age_limit ?? 0) >= 18) {
    return { status: 'not-supported', reason: 'age-check' }
  }

  if (video.grabmux_photo) return storyPhoto(value as object, video, site)

  if (video.live_status === 'is_upcoming') return { status: 'not-supported', reason: 'upcoming' }

  const isLive = video.live_status === 'is_live'
  // The stream has ended, but YouTube has not finished the video of it.
  const isEnding = video.live_status === 'post_live'
  const usable = usableFormats(site, video.formats)
  const media = isLive ? recordable(site, usable) : isEnding ? complete(usable) : usable
  if ((isLive || isEnding) && media.length === 0) return { status: 'not-supported', reason: 'live' }
  if (media.length === 0 && site !== 'youtube')
    return { status: 'not-supported', reason: 'no-video' }
  const formats = media.filter((format) => !format.has_drm)
  const isFiltered = formats.length < media.length
  if (media.length > 0 && formats.length === 0) return { status: 'not-supported', reason: 'drm' }

  const about = {
    title: video.title,
    channel: video.channel ?? video.uploader ?? null,
    durationSeconds: isLive ? null : (video.duration ?? null),
  }
  return {
    status: 'ok',
    ...(video.availability === 'public' && { isPublic: true }),
    infoJson:
      isFiltered || isLive || isEnding || site !== 'youtube' || json === undefined
        ? JSON.stringify(withFormats(value, formats))
        : json,
    details: {
      id: isKnown(site) ? videoIdFor(site, video.id) : video.id,
      ...about,
      publishedOn: dayOf(video.upload_date),
      thumbnailUrl: pictureOf(video),
      coverUrls: coversOf(video),
      formats,
      isPartlyProtected: isFiltered || video._has_drm === true,
      isHeldBack: false,
      ...(isLive
        ? { isLive, subtitles: [], translations: [], chapters: [] }
        : {
            subtitles: listSubtitles(video.subtitles, video.automatic_captions),
            translations: listTranslations(video.subtitles, video.automatic_captions),
            chapters: chaptersOf(video.chapters, video.duration),
            song: songIn(value, site, about),
          }),
      ...(video.grabmux_clip && { clip: video.grabmux_clip }),
    },
  }
}

export function dayOf(date: string | null | undefined): string | null {
  const [, year, month, day] = /^(\d{4})(\d\d)(\d\d)$/.exec(date ?? '') ?? []
  return year ? `${year}-${month}-${day}` : null
}

/** yt-dlp gets this back for the download, so it cannot choose a stream that was left out. */
function withFormats(info: unknown, usable: VideoFormat[]): object {
  const { formats = [], ...rest } = info as { formats?: { format_id: string }[] }
  const ids = new Set(usable.map(({ format_id }) => format_id))
  return { ...rest, formats: formats.filter(({ format_id }) => ids.has(format_id)) }
}
