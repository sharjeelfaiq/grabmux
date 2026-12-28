import { MAX_PLANNED, type PlannedFacts } from '@shared/facts/live/planned'
import { choiceOf } from '@shared/facts/video/preset'
import type { QualityChoice } from '@shared/facts/video/quality'
import { linkTo } from '@shared/facts/sites/video-link'
import type { ConnectionGuard } from '@shared/backend/internet/connection'
import type { Downloads } from '@shared/backend/downloads/downloads'
import type { BackendOptions } from '@shared/backend/options'
import type { QueueAdditions } from '@shared/backend/queue/queue-additions'
import { videoForPage } from '@shared/backend/video/video-for-page'
import type { KnownVideo, Readings } from '@shared/backend/video/readings'
import type { Tell } from '@shared/backend/app/teller'
import { usableQuality } from '@shared/backend/video/qualities'
import { PlannedStreams, type Found } from './planned-streams'

interface Around {
  additions: QueueAdditions
  /** Stops the queued download that is running. It keeps its place and its files. */
  hold: () => Promise<void>
  onChange: () => void
  notify: Tell
}

/** Joins the waiting for streams with the parts that read and save. */
export class PlannedDownloads extends PlannedStreams {
  private recorded: { jobId: string; video: KnownVideo; quality: QualityChoice } | undefined

  constructor(
    private readonly options: Pick<BackendOptions, 'settings' | 'isWoken' | 'pictures'>,
    readings: Readings,
    private readonly downloads: Downloads,
    guard: ConnectionGuard,
    private readonly around: Around,
  ) {
    super({
      settings: options.settings,
      isWoken: options.isWoken,
      notify: around.notify,
      onChange: around.onChange,
      obstacle: async ({ isPremiere }) => {
        // A premiere waits in the queue like any other video.
        if (isPremiere) return undefined
        if (downloads.isRecording) return 'Another stream is being recorded.'
        return (await guard.mayDownload()) ? undefined : guard.reason
      },
      read: (videoId) => readPlanned(readings, videoId),
      save: (video) => {
        readings.remember(video)
        const { quality } = choiceOf(options.settings.get())
        around.additions.addPost({ videoIds: [video.details.id], quality, start: true })
      },
      record: async (video) => {
        const settings = options.settings.get()
        const usual = choiceOf(settings).quality
        // The small files belong to a finished video.
        const wanted: QualityChoice =
          usual.kind === 'files' ? { kind: 'best' } : { ...usual, extras: undefined }
        const quality = usableQuality(wanted, video.details, settings.defaultContainer)
        const launched = await downloads.startFirst(video, { quality }, () => this.makeRoom())
        const { reply, done } = launched
        if (!reply.ok) return reply.message
        this.recorded = { jobId: reply.jobId, video, quality }
        void done?.then(around.onChange)
        return undefined
      },
    })
  }

  /** Answers with why it cannot wait for this one, or with null. */
  wait(facts: PlannedFacts): string | null {
    if (!this.add(facts)) return `Grabmux waits for ${MAX_PLANNED} videos at most.`
    void this.options.pictures.save(facts.videoId)
    return null
  }

  /** What is being downloaded goes on after the recording. */
  private async makeRoom(): Promise<void> {
    if (this.downloads.isRecording) throw new Error('The user records another stream')
    await this.around.hold()
    const job = await this.downloads.pause()
    if (job) this.around.additions.wait({ ...job, readAt: Date.now() }, job)
  }

  /** The recording that Grabmux began by itself, which the page has to hear about. */
  get recording() {
    if (!this.recorded || this.downloads.current?.jobId !== this.recorded.jobId) return undefined
    const { jobId, video, quality } = this.recorded
    return { jobId, quality, video: videoForPage(video.details, video.usedSession ?? false) }
  }
}

async function readPlanned(readings: Readings, videoId: string): Promise<Found | undefined> {
  const warning = readings.warning(videoId)
  if (warning) return { status: 'failed', failure: warning }
  const reading = readings.start({ id: videoId, url: linkTo(videoId) }, { isPlanned: true })
  const read = await reading.read
  if (!read) return undefined
  const { result, usedSession } = read
  if (result.status !== 'ok') {
    const failure = await readings.failure(read, reading)
    if (!failure.planned) return { status: 'failed', failure }
    return { status: 'planned', startsAt: failure.planned.startsAt }
  }
  const { details, infoJson } = result
  const video = { details, infoJson, usedSession, readAt: Date.now() }
  return { status: details.isLive ? 'live' : 'finished', video }
}
