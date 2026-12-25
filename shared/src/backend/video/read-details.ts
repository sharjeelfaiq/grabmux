import { z } from 'zod'
import type { FailureKind } from '@shared/failures'
import type { SubtitleTrack } from '@shared/subtitles'
import { checkVideoLink } from '@shared/video-link'
import { KEPT_MESSAGE, type KeptPlayers } from '../engines/keep-player'
import type { Programs } from '../engines/programs'
import type { JobLog } from '@platform/job-log'
import { runProgram } from '@platform/run-program'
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
  /** True, or 'maybe' if yt-dlp is not sure. */
  has_drm: z.union([z.boolean(), z.string()]).nullish(),
})
export type VideoFormat = z.infer<typeof formatSchema>

/** By language. A list that cannot be read must not stop the download of the video. */
const subtitlesSchema = z
  .record(z.string(), z.array(z.object({ name: z.string().nullish(), url: z.string().nullish() })))
  .nullish()
  .catch(null)
type SubtitleLists = z.infer<typeof subtitlesSchema>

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
  /** yt-dlp has already left out streams that are certainly protected. */
  _has_drm: z.boolean().nullish().catch(null),
  subtitles: subtitlesSchema,
  automatic_captions: subtitlesSchema,
})

export interface VideoDetails {
  id: string
  title: string
  channel: string | null
  durationSeconds: number | null
  thumbnailUrl: string | null
  /** Formats with video or audio that are not DRM-protected. */
  formats: VideoFormat[]
  /** YouTube also has protected formats, which are not in the list. */
  isPartlyProtected: boolean
  /** YouTube offers only a low quality, and yt-dlp says that it may be holding back better ones. */
  isHeldBack: boolean
  /** Real subtitles first, then automatic captions. */
  subtitles: SubtitleTrack[]
}

type NotSupportedReason = Extract<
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
  const formats = media.filter((format) => !format.has_drm)
  const isFiltered = formats.length < media.length
  if (media.length > 0 && formats.length === 0) return { status: 'not-supported', reason: 'drm' }

  return {
    status: 'ok',
    infoJson: isFiltered ? withoutProtected(value) : json,
    details: {
      id: video.id,
      title: video.title,
      channel: video.channel ?? video.uploader ?? null,
      durationSeconds: video.duration ?? null,
      thumbnailUrl: video.thumbnail ?? null,
      formats,
      isPartlyProtected: isFiltered || video._has_drm === true,
      isHeldBack: false,
      subtitles: listSubtitles(video.subtitles, video.automatic_captions),
    },
  }
}

/** yt-dlp gets this back for the download, so it cannot choose a protected stream. */
function withoutProtected(info: unknown): string {
  const { formats, ...rest } = info as { formats: { has_drm?: unknown }[] }
  return JSON.stringify({ ...rest, formats: formats.filter((format) => !format.has_drm) })
}

/**
 * YouTube offers its automatic captions in every language, as machine translations.
 * Only those in the language that is spoken are listed.
 */
function listSubtitles(manual: SubtitleLists, automatic: SubtitleLists): SubtitleTrack[] {
  const list = (lists: SubtitleLists, isAutomatic: boolean) =>
    Object.entries(lists ?? {})
      // The replay of a live chat is listed as if it were a language.
      .filter(([id, files]) => /^\w[\w-]{0,63}$/.test(id) && id !== 'live_chat' && files.length > 0)
      .filter(([, files]) => !files.some(({ url }) => /[?&]tlang=/.test(url ?? '')))
      .map(([id, files]) => {
        const name = files.find(({ name }) => name)?.name ?? id
        return { id, name: name.replace(/ \(Original\)$/, ''), isAutomatic }
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'en'))
  const real = list(manual, false)
  const captions = list(automatic, true)
  const originals = captions.filter(({ id }) => id.endsWith('-orig'))
  return [
    ...real,
    ...(originals.length > 0 ? originals : captions).filter(
      ({ id }) => !real.some((track) => track.id === id),
    ),
  ]
}

/**
 * yt-dlp picks streams even when it only reads the details, and downloads a piece of
 * those that may be protected to test them. The end is what it uses by default.
 */
const UNPROTECTED_FIRST = 'bv*[has_drm!=?maybe]+ba[has_drm!=?maybe]/b[has_drm!=?maybe]/bv*+ba/b'

export interface ReadDetailsRun {
  result: Promise<DetailsResult>
  stop: () => Promise<void>
}

/** yt-dlp says this when YouTube sent the names of versions without their addresses. */
const HELD_BACK = /YouTube may have enabled the SABR-only streaming experiment/
/** With a better version than this, nothing that matters is missing. */
const LOW = 480

/** Often another way of asking YouTube still gave the better versions, and then there is nothing to say. */
function noteHeldBack(result: DetailsResult, output: string): DetailsResult {
  if (result.status !== 'ok' || !HELD_BACK.test(output)) return result
  const sides = result.details.formats.flatMap(({ width, height }) =>
    width && height ? [Math.min(width, height)] : [],
  )
  if (Math.max(0, ...sides) > LOW) return result
  return { ...result, details: { ...result.details, isHeldBack: true } }
}

/** yt-dlp says this when streams are missing because YouTube's player was not understood. */
const NOT_SOLVED = /challenge solving failed|Signature solving failed/
const NO_FOLDER = 'Invalid plugin directory'

/** Asks yt-dlp what a link points to. Nothing is downloaded. */
export function readDetails(programs: Programs, link: string, log?: JobLog): ReadDetailsRun {
  const { keep } = programs.ytDlp
  let isStopped = false
  let current = runOnce(programs, link, log, keep)
  const result = current.result.then(async ({ details, output, usedKept }) => {
    if (isStopped) return details
    // Something may have deleted the folder since Grabmux started.
    if (keep && output.includes(NO_FOLDER)) {
      current = runOnce(programs, link, log)
      return (await current.result).details
    }
    if (!keep || !usedKept || !NOT_SOLVED.test(output)) return details
    // What was kept may be the reason, and a video must not lose a quality because of it.
    current = runOnce(programs, link, log, keep, ['--rm-cache-dir'])
    const again = (await current.result).details
    return again.status === 'failed' ? details : again
  })
  return {
    result,
    stop: async () => {
      isStopped = true
      await current.stop()
    },
  }
}

function runOnce(
  programs: Programs,
  link: string,
  log?: JobLog,
  keep?: KeptPlayers,
  extraArgs: string[] = [],
) {
  let usedKept = false
  const start = Date.now()
  const json: string[] = []
  const messages: string[] = []
  const program = runProgram({
    file: programs.ytDlp.path,
    args: [
      ...commonArgs(programs, keep),
      ...extraArgs,
      '-f',
      UNPROTECTED_FIRST,
      '--dump-single-json',
    ],
    links: [link],
    timeLimitMs: 90_000,
    log,
    // stdout is the JSON result, which is large.
    shouldLog: (_line, source) => source === 'stderr',
    onLine: (line, source) => {
      if (source === 'stdout') json.push(line)
      else if (isMessage(line)) messages.push(line)
      else if (line.startsWith(KEPT_MESSAGE)) usedKept = true
    },
  })
  const finish = (details: DetailsResult, output: string) => {
    const seconds = ((Date.now() - start) / 1000).toFixed(1)
    log?.write(`Reading took ${seconds} s${usedKept ? ' with the kept player' : ''}`)
    return { details, output, usedKept }
  }
  const result = program.finished.then(({ code, reason }) => {
    const output = messages.join('\n')
    const failed = (text: string) => finish({ status: 'failed', output: text }, output)
    if (reason === 'time-limit') {
      return failed(`${output}\nReading the video details took too long.`)
    }
    if (code !== 0) return failed(output)
    const details = parseDetails(json.join('\n'))
    const asked = checkVideoLink(link)
    // For a film that must be paid for, yt-dlp returns its trailer instead.
    const isOther = details.status === 'ok' && asked.ok && details.details.id !== asked.id
    const trailer: DetailsResult = { status: 'not-supported', reason: 'purchase' }
    return finish(isOther ? trailer : noteHeldBack(details, output), output)
  })
  return { result, stop: program.stop }
}
