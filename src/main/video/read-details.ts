import { z } from 'zod'
import type { FailureKind } from '@shared/failures'
import { checkVideoLink } from '@shared/video-link'
import type { Programs } from '../engines/store'
import type { JobLog } from '../process/job-log'
import { runProgram } from '../process/run-program'
import { commonArgs, isMessage } from './yt-dlp'

const formatSchema = z.object({
  format_id: z.string(),
  ext: z.string(),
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
  language_preference: z.number().nullish(),
  has_drm: z.union([z.boolean(), z.string()]).nullish(),
})
export type VideoFormat = z.infer<typeof formatSchema>

const detailsSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  channel: z.string().nullish(),
  uploader: z.string().nullish(),
  duration: z.number().nullish(),
  thumbnail: z.string().nullish(),
  live_status: z.string().nullish(),
  availability: z.string().nullish(),
  formats: z.array(formatSchema).default([]),
})

export interface VideoDetails {
  id: string
  title: string
  channel: string | null
  durationSeconds: number | null
  thumbnailUrl: string | null
  /** Formats with video or audio that are not DRM-protected. */
  formats: VideoFormat[]
}

export type NotSupportedReason = Extract<
  FailureKind,
  'live' | 'upcoming' | 'drm' | 'private' | 'members-only' | 'purchase'
>

export type DetailsResult =
  /** infoJson is passed back to yt-dlp, so YouTube is asked only once per video. */
  | { status: 'ok'; details: VideoDetails; infoJson: string }
  | { status: 'not-supported'; reason: NotSupportedReason }
  | { status: 'failed'; output: string }

const hasMedia = (format: VideoFormat) =>
  (format.vcodec ?? 'none') !== 'none' || (format.acodec ?? 'none') !== 'none'

const RESTRICTED: Partial<Record<string, NotSupportedReason>> = {
  private: 'private',
  subscriber_only: 'members-only',
  premium_only: 'purchase',
}

/** Reads the JSON that yt-dlp prints for one video. */
export function parseDetails(json: string): DetailsResult {
  let value: unknown
  try {
    value = JSON.parse(json)
  } catch {
    return { status: 'failed', output: 'yt-dlp did not return readable video details.' }
  }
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

  // post_live: the stream has ended but YouTube has not finished the recording.
  if (video.live_status === 'is_live' || video.live_status === 'post_live') {
    return { status: 'not-supported', reason: 'live' }
  }
  if (video.live_status === 'is_upcoming') return { status: 'not-supported', reason: 'upcoming' }

  const media = video.formats.filter(hasMedia)
  const formats = media.filter((format) => format.has_drm !== true)
  if (media.length > 0 && formats.length === 0) return { status: 'not-supported', reason: 'drm' }

  return {
    status: 'ok',
    infoJson: json,
    details: {
      id: video.id,
      title: video.title,
      channel: video.channel ?? video.uploader ?? null,
      durationSeconds: video.duration ?? null,
      thumbnailUrl: video.thumbnail ?? null,
      formats,
    },
  }
}

export interface ReadDetailsRun {
  result: Promise<DetailsResult>
  stop: () => Promise<void>
}

/** Asks yt-dlp what a link points to. Nothing is downloaded. */
export function readDetails(programs: Programs, link: string, log?: JobLog): ReadDetailsRun {
  const json: string[] = []
  const messages: string[] = []
  const program = runProgram({
    file: programs.ytDlp.path,
    args: [...commonArgs(programs), '--dump-single-json'],
    links: [link],
    timeLimitMs: 90_000,
    log,
    // stdout is the JSON result, which is large.
    shouldLog: (_line, source) => source === 'stderr',
    onLine: (line, source) => {
      if (source === 'stdout') json.push(line)
      else if (isMessage(line)) messages.push(line)
    },
  })
  const result = program.finished.then(({ code, reason }): DetailsResult => {
    const output = messages.join('\n')
    if (code === 0) {
      const details = parseDetails(json.join('\n'))
      const asked = checkVideoLink(link)
      // For a film that must be paid for, yt-dlp returns its trailer instead.
      const isOther = details.status === 'ok' && asked.ok && details.details.id !== asked.id
      return isOther ? { status: 'not-supported', reason: 'purchase' } : details
    }
    if (reason === 'time-limit') {
      return { status: 'failed', output: `${output}\nReading the video details took too long.` }
    }
    return { status: 'failed', output }
  })
  return { result, stop: program.stop }
}
