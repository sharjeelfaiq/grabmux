import { secondsDone } from '@shared/backend/engines/ffmpeg-args'
import type { DownloadStep, Progress, RestartReason } from '@shared/api'
import { z } from 'zod'
import { bytesOf } from '@shared/backend/video/qualities'
import type { VideoDetails } from '@shared/backend/video/parse-details'
import { hasVideo } from '@shared/backend/video/site-formats'
import { chosenStreams } from '@shared/backend/video/stream-plan'

const PROGRESS = '@progress '
const STEP = '@step '

/** Makes yt-dlp print its progress as JSON instead of text for people. */
export const PROGRESS_ARGS = [
  '--progress-template',
  `download:${PROGRESS}{"id":%(info.format_id)j,"progress":%(progress.{status,downloaded_bytes,total_bytes,total_bytes_estimate,speed})j}`,
  '--progress-template',
  `postprocess:${STEP}%(progress.{status,postprocessor})j`,
]

/** FFmpeg downloads a part by itself, and tells in its own way how far it is. */
export const PART_PROGRESS_ARGS = ['-nostats', '-loglevel', 'warning', '-progress', 'pipe:2']
export const isPartProgress = (line: string) =>
  /^(frame|fps|stream_\w+|bitrate|total_size|out_time(_[um]s)?|dup_frames|drop_frames|speed|progress)=/.test(
    line,
  )

export const isProgressLine = (line: string) => line.startsWith(PROGRESS) || line.startsWith(STEP)

const amount = z.number().nonnegative().nullish().catch(null)
const progressSchema = z.object({
  id: z.string(),
  progress: z.object({
    status: z.string().nullish(),
    downloaded_bytes: amount,
    total_bytes: amount,
    total_bytes_estimate: amount,
    speed: amount,
  }),
})
/** How much of a stream has arrived, if this line says so. */
export function bytesSoFar(line: string): { id: string; bytes: number } | undefined {
  if (!line.startsWith(PROGRESS)) return undefined
  const { data } = progressSchema.safeParse(parseJson(line.slice(PROGRESS.length)))
  const bytes = data?.progress.downloaded_bytes
  return data && bytes ? { id: data.id, bytes } : undefined
}
/** How large a whole stream is, as the site says. A stream in pieces has only an estimate. */
export function sizeSoFar(
  line: string,
): { id: string; total: number | null; isInPieces: boolean } | undefined {
  if (!line.startsWith(PROGRESS)) return undefined
  const { data } = progressSchema.safeParse(parseJson(line.slice(PROGRESS.length)))
  // The last line of a stream only counts what has arrived.
  if (!data || data.progress.status !== 'downloading') return undefined
  const { total_bytes: total = null, total_bytes_estimate: estimate } = data.progress
  return { id: data.id, total, isInPieces: total === null && !!estimate }
}
const stepSchema = z.object({ status: z.string(), postprocessor: z.string() })

// Merging and checking are short, so downloading gets most of the bar.
const DOWNLOADED = 96
const MERGED = 98
const CHECKED = 99
/** Converting takes a while, so it gets its own part of the bar after this. */
const DOWNLOADED_TO_CONVERT = 60

interface Stream {
  step: 'video' | 'audio'
  downloaded: number
  total: number | null
}

const START: Progress = { step: 'video', percent: 0, bytesPerSecond: null, secondsLeft: null }

/** Turns yt-dlp's output into one percentage for the whole job. */
export class ProgressTracker {
  private readonly streams = new Map<string, Stream>()
  private highest = 0
  private state: Progress = START
  private restarted: RestartReason | undefined
  private partBegan: number | undefined

  constructor(
    private readonly details: Pick<VideoDetails, 'formats' | 'durationSeconds'>,
    private readonly converts = false,
  ) {}

  /** Where the bar is when everything has arrived. */
  private get downloaded(): number {
    return this.converts ? DOWNLOADED_TO_CONVERT : DOWNLOADED
  }

  get current(): Progress {
    return { ...this.state, ...(this.restarted && { restarted: this.restarted }) }
  }

  /** The earlier files could not be used, so everything is downloaded again. */
  restart(reason: RestartReason): void {
    this.restarted = reason
    this.streams.clear()
    this.highest = 0
    this.state = START
  }

  /** Returns true when the job moved to another step. */
  read(line: string): boolean {
    const before = this.state.step
    const chosen = chosenStreams(line)
    if (chosen) this.plan(chosen)
    else if (line.startsWith(PROGRESS)) this.readProgress(line.slice(PROGRESS.length))
    else if (line.startsWith(STEP)) this.readStep(line.slice(STEP.length))
    else if (isPartProgress(line)) this.readPart(line)
    else return this.readRetry(line)
    return this.state.step !== before
  }

  private readRetry(line: string): boolean {
    const [, attempt, of] =
      /^\[download\] Got error: .*Retrying .*\((\d+)\/(\d+)\)/.exec(line) ?? []
    if (!attempt || !of) return false
    const { step, percent, streamPercent } = this.state
    const retry = { attempt: Number(attempt), of: Number(of) }
    this.state = {
      step,
      percent,
      ...(streamPercent !== undefined && { streamPercent }),
      bytesPerSecond: null,
      secondsLeft: null,
      retry,
    }
    return true
  }

  recording({ seconds, bytes, waits }: NonNullable<Progress['recorded']>): void {
    const recorded = { seconds, bytes, waits }
    this.state = {
      ...{ step: 'recording', percent: null, bytesPerSecond: null, secondsLeft: null },
      recorded,
    }
  }

  merging(): void {
    this.enter('merging', DOWNLOADED)
  }

  checking(): void {
    this.enter('checking', this.converts ? this.downloaded : MERGED)
  }

  /** Takes how much is done, from 0 to 1. Returns true when this step has just begun. */
  converting(
    done: number,
    step: 'converting' | 'cutting' | 'removing' | 'splitting' = 'converting',
  ): boolean {
    const isNew = this.state.step !== step
    this.enter(step, this.downloaded + done * (MERGED - this.downloaded))
    this.state = { ...this.state, streamPercent: done * 100 }
    return isNew
  }

  savingSubtitles(): void {
    this.enter('subtitles', CHECKED)
  }

  savingFiles(): void {
    this.enter('files', 0)
  }

  private plan(ids: string[]): void {
    for (const id of ids) this.stream(id)
    const first = ids[0]
    if (first) this.state = { ...this.state, step: this.stream(first).step }
  }

  private stream(id: string): Stream {
    const known = this.streams.get(id)
    if (known) return known
    const format = this.details.formats.find((candidate) => candidate.format_id === id)
    const stream: Stream = {
      step: !format || hasVideo(format) ? 'video' : 'audio',
      downloaded: 0,
      total: format ? bytesOf(format, this.details.durationSeconds) : null,
    }
    this.streams.set(id, stream)
    return stream
  }

  private readProgress(text: string): void {
    const parsed = progressSchema.safeParse(parseJson(text))
    if (!parsed.success) return
    const { id, progress } = parsed.data
    const stream = this.stream(id)
    stream.downloaded = progress.downloaded_bytes ?? stream.downloaded
    stream.total = progress.total_bytes ?? progress.total_bytes_estimate ?? stream.total
    // A stream from an earlier attempt is reported as finished, without an amount.
    if (progress.status === 'finished') stream.downloaded = stream.total ?? stream.downloaded

    const all = [...this.streams.values()]
    const downloaded = all.reduce((sum, { downloaded }) => sum + downloaded, 0)
    const total = all.some((one) => one.total === null)
      ? null
      : all.reduce((sum, one) => sum + Math.max(one.total ?? 0, one.downloaded), 0)
    const speed = progress.speed || null
    const { downloaded: done, total: size } = stream
    this.state = {
      step: stream.step,
      percent: total ? this.raise((downloaded / total) * this.downloaded) : null,
      ...(size && { streamPercent: Math.min(100, (done / size) * 100) }),
      bytesPerSecond: speed,
      secondsLeft: total !== null && speed ? Math.ceil((total - downloaded) / speed) : null,
    }
  }

  /** Nobody knows how many bytes a part has, but its length is known. */
  private readPart(line: string): void {
    const { durationSeconds } = this.details
    const seconds = secondsDone(line)
    if (seconds === undefined || !durationSeconds) return
    this.partBegan ??= Date.now()
    const share = Math.min(1, seconds / durationSeconds)
    const passed = (Date.now() - this.partBegan) / 1000
    this.state = {
      step: this.state.step,
      percent: this.raise(share * this.downloaded),
      bytesPerSecond: null,
      // The first moments say nothing about the rest.
      secondsLeft: share > 0.02 && passed > 2 ? Math.ceil((passed / share) * (1 - share)) : null,
    }
  }

  private readStep(text: string): void {
    const parsed = stepSchema.safeParse(parseJson(text))
    if (!parsed.success || parsed.data.status !== 'started') return
    if (/^(Merger|VideoRemuxer|Fixup)/.test(parsed.data.postprocessor)) {
      this.enter('merging', this.downloaded)
    }
  }

  private enter(step: DownloadStep, percent: number): void {
    this.state = { step, percent: this.raise(percent), bytesPerSecond: null, secondsLeft: null }
  }

  private raise(percent: number): number {
    this.highest = Math.max(this.highest, percent)
    return this.highest
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}
