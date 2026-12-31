import { readFile } from 'node:fs/promises'
import type { KeptTextsState } from '@shared/api'
import {
  canTryAgain,
  failureInWords,
  isAboutDevice,
  isAboutSite,
} from '@shared/facts/problems/failures'
import { isUntested, siteOf } from '@shared/facts/sites/sites'
import { isStatus } from '@shared/facts/statuses/status'
import { firstTrack } from '@shared/facts/text/video-text'
import { isWithoutStreams } from '@shared/facts/video/quality'
import type { KeptText } from '@shared/backend/database/texts'
import type { Job } from '@shared/backend/downloads/job'
import type { BackendOptions } from '@shared/backend/options'
import { descriptionIn } from '@shared/backend/files/about-files'
import { earlierBotCheck } from '@shared/backend/sign-in/bot-checks'
import { paragraphsIn } from './paragraphs'
import type { SubtitleFile } from './subtitles'
import { ASKED_TOO_OFTEN, type VideoTexts } from './video-texts'

type Options = Pick<BackendOptions, 'settings' | 'history' | 'texts' | 'queuePauseMs'>

/** Between two videos that were saved before, and after each group of them. */
const PAUSE_MS = 5000
const LONG_PAUSE_MS = 60_000
const GROUP = 20
/** A site is asked about the video, and then for its text. */
const REQUESTS = 2

/** Keeps what is said in the saved videos, and the words below them. Nothing that goes wrong here matters to a download. */
export class KeepTexts {
  /** From the subtitles that are being saved. Null if the site did not give them out. */
  private readonly heard = new Map<string, KeptText | null>()
  private readonly waiting: Pick<Job, 'details' | 'infoJson'>[] = []
  private isLoading = false
  /** What is running, or ran last. */
  private loads: Promise<void> | undefined
  private adds: Promise<void> | undefined
  private adding: { done: number; all: number; stop: AbortController } | null = null
  private problem: string | null = null

  constructor(
    private readonly options: Options,
    /** Set after this was made, because the two need each other. */
    private readonly loader: () => VideoTexts,
    private readonly closing: AbortSignal,
  ) {
    closing.addEventListener('abort', () => this.adding?.stop.abort())
  }

  /** A text is being loaded for a video that is saved already. */
  get isBusy(): boolean {
    return this.isLoading
  }

  /** Afterwards nothing of a text that was being loaded is left on the drive. */
  async close(): Promise<void> {
    await Promise.all([this.loads, this.adds])
  }

  private isWanted({ details, quality }: Job): boolean {
    const { keepTexts } = this.options.settings.get()
    return keepTexts && !details.isLive && !isWithoutStreams(quality)
  }

  /** Takes the text from the subtitles that are saved anyway, so that the site is not asked once more. */
  hearing(job: Job): ((files: SubtitleFile[]) => Promise<void>) | undefined {
    if (!this.isWanted(job)) return undefined
    const { id, title, subtitles } = job.details
    return async (files) => {
      this.heard.set(id, null)
      const { subtitleLanguages } = this.options.settings.get()
      const tracks = files.map(({ track }) => track)
      const track = firstTrack(tracks, subtitleLanguages)
      const file = files.find((one) => one.track === track)?.file
      const text = file && (await readFile(file, 'utf8').catch(() => undefined))
      if (!track || text === undefined) return
      const paragraphs = paragraphsIn(text, track.isAutomatic)
      this.heard.set(id, { title, tracks: subtitles, track, paragraphs })
    }
  }

  /** The video is in the list now. If its text is not known yet, the site is asked behind everything else. */
  saved(job: Job): void {
    const { details, infoJson } = job
    const { id, subtitles } = details
    const heard = this.heard.get(id)
    this.heard.delete(id)
    this.quietly(() => this.keepDescription(id, descriptionIn(infoJson)))
    // It is not asked for the same once more.
    if (heard === null || !this.isWanted(job)) return
    this.quietly(() => {
      if (heard) return this.options.texts.put(id, heard)
      if (this.options.texts.get(id)) return
      if (subtitles.length === 0) return this.options.texts.put(id)
      if (earlierBotCheck(this.options, siteOf(id))) return
      this.waiting.push({ details, infoJson })
      if (!this.isLoading) this.loads = this.loadWaiting()
    })
  }

  /** The site has sent the words with everything else. A post that lost them must not cost the ones that are here. */
  private keepDescription(videoId: string, text: string | undefined): void {
    const { settings, texts } = this.options
    if (text === undefined || !settings.get().keepTexts) return
    if (text || texts.description(videoId) === undefined) texts.putDescription(videoId, text)
  }

  private async loadWaiting(): Promise<void> {
    this.isLoading = true
    for (let next = this.waiting.shift(); next; next = this.waiting.shift()) {
      const { id, subtitles } = next.details
      const track = firstTrack(subtitles, this.options.settings.get().subtitleLanguages)
      if (this.closing.aborted || !track) continue
      const loaded = await this.loader().loadTrack(next, track, this.closing)
      if (loaded.status === 'ok') this.quietly(() => this.options.texts.put(id, loaded.text))
    }
    this.isLoading = false
  }

  /** The user reads the text of a saved video that has none here yet. */
  loaded(videoId: string, { text, description }: { text?: KeptText; description?: string }): void {
    const { history, settings, texts } = this.options
    if (!settings.get().keepTexts) return
    if (!history.list().some((item) => item.videoId === videoId)) return
    this.quietly(() => this.keepDescription(videoId, description))
    if (text) this.quietly(() => texts.put(videoId, text))
  }

  /** Lets go of the texts of videos that are not in the list any more. */
  tidy(): void {
    const saved = new Set(this.options.history.list().map(({ videoId }) => videoId))
    this.quietly(() => this.options.texts.keepOnly((videoId) => saved.has(videoId)))
  }

  state(): KeptTextsState {
    const { adding, problem } = this
    const missing = this.missing()
    const copy = this.quietly(() => this.options.texts.forCopy())
    return {
      ...(this.quietly(() => this.options.texts.size()) ?? { videos: 0, bytes: 0 }),
      copy: { videos: copy?.videos ?? 0, bytes: copy?.bytes ?? 0 },
      missing: missing.length,
      requests: missing.reduce((sum, { hasText }) => sum + (hasText ? 1 : REQUESTS), 0),
      problem,
      adding: adding && { done: adding.done, all: adding.all },
    }
  }

  /** Saved videos whose text or description nobody has asked for yet. */
  private missing(): { videoId: string; hasText: boolean }[] {
    const { history, settings, texts } = this.options
    const { untestedSites } = settings.get()
    const known = this.quietly(() => ({ said: texts.known(), below: texts.described() }))
    if (!known) return []
    const videos = history.list().flatMap(({ videoId, quality }) => {
      const isOther = isStatus(videoId) || isWithoutStreams(quality)
      const isRefused = isUntested(videoId) && !untestedSites
      const isKnown = known.said.has(videoId) && known.below.has(videoId)
      return isOther || isRefused || isKnown ? [] : videoId
    })
    return [...new Set(videos)].map((videoId) => ({ videoId, hasText: known.said.has(videoId) }))
  }

  /** Asks the sites for the texts of videos that were saved before. */
  add(): void {
    if (this.adding) return
    this.problem = null
    this.adds = this.addAll(this.missing())
  }

  stop(): void {
    this.adding?.stop.abort()
  }

  private async addAll(videos: ReturnType<KeepTexts['missing']>): Promise<void> {
    const stop = new AbortController()
    const adding = { done: 0, all: videos.length, stop }
    this.adding = adding
    for (const video of videos) {
      if (adding.done > 0) await this.pause(adding.done, stop.signal)
      if (stop.signal.aborted || !(await this.addOne(video, stop.signal))) break
      adding.done++
    }
    this.adding = null
  }

  /** Answers whether it can go on with the next one. */
  private async addOne(
    { videoId, hasText }: { videoId: string; hasText: boolean },
    signal: AbortSignal,
  ): Promise<boolean> {
    const { texts } = this.options
    const loaded = await this.loader().load({ videoId }, signal, !hasText)
    if (loaded.status === 'stopped') return false
    this.quietly(() => this.keepDescription(videoId, loaded.description))
    if (loaded.status === 'ok') this.quietly(() => texts.put(videoId, loaded.text))
    if (loaded.status === 'none' && !hasText) this.quietly(() => texts.put(videoId))
    if (loaded.status !== 'failed') return true
    const { failure, message } = loaded
    if (
      failure
        ? isAboutSite(failure.kind) || isAboutDevice(failure.kind)
        : message === ASKED_TOO_OFTEN
    ) {
      this.problem = failure ? failureInWords(failure) : message
      return false
    }
    // The video is gone or private now, and that stays so.
    if (failure && !canTryAgain(failure.kind)) {
      this.quietly(() => this.keepDescription(videoId, ''))
      if (!hasText) this.quietly(() => texts.put(videoId))
    }
    return true
  }

  private pause(done: number, signal: AbortSignal): Promise<void> {
    const { queuePauseMs } = this.options
    const time = queuePauseMs ?? (done % GROUP === 0 ? LONG_PAUSE_MS : PAUSE_MS)
    return new Promise((end) => {
      const timer = setTimeout(end, time)
      signal.addEventListener('abort', () => (clearTimeout(timer), end()), { once: true })
    })
  }

  /** The videos matter more than their texts. */
  private quietly<T>(work: () => T): T | undefined {
    try {
      return work()
    } catch {
      return undefined
    }
  }

  /** Deletes all of them. */
  delete(): void {
    this.stop()
    this.waiting.length = 0
    this.quietly(() => this.options.texts.startAgain())
  }
}
