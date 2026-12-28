import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { RequestInput, TextOutcome, VideoTextReply } from '@shared/api'
import { failureInWords } from '@shared/facts/problems/failures'
import { isUntested } from '@shared/facts/sites/sites'
import { trackName, type SubtitleTrack } from '@shared/facts/text/subtitles'
import { checkAnyLink } from '@shared/facts/sites/untested-link'
import { checkVideoLink, linkTo } from '@shared/facts/sites/video-link'
import type { Failure } from '@shared/facts/problems/failures'
import { firstTrack, paragraphsWith, plainTextOf } from '@shared/facts/text/video-text'
import type { KeptText } from '@shared/backend/database/texts'
import { errorText } from '@shared/backend/common/error-text'
import type { Logs } from '@shared/backend/problems/logs'
import type { BackendOptions } from '@shared/backend/options'
import { createWorkFolder } from '@shared/backend/files/folders'
import { INFO_FILE } from '@shared/backend/engines/yt-dlp'
import { shortName } from '@shared/backend/files/file-name'
import { paragraphsIn, type TimedParagraph } from './paragraphs'
import { fetchSubtitles } from './subtitles'
import type { KnownVideo, Readings } from '@shared/backend/video/readings'

/** The user can go back to another language without asking the site again. */
const SHOWN = 6
const LONGEST_NAME = 120
const NOT_LOADED = 'The site did not give out the text. Try again later.'
const NOT_ALLOWED = 'Other websites are switched off in Settings under Internet.'
export const ASKED_TOO_OFTEN = 'The site was asked for subtitles too often. Try again later.'

type Options = Pick<
  BackendOptions,
  'programs' | 'settings' | 'saveText' | 'writeClipboard' | 'texts'
>

type LoadedText =
  | { status: 'ok'; text: KeptText }
  | { status: 'none' | 'stopped' }
  | {
      status: 'failed'
      message: string
      /** Why the video could not be read. Missing if only its text could not. */
      failure?: Failure
      others?: Pick<KeptText, 'tracks' | 'track'>
    }

/** Reads what is said in a video: of a saved one from its kept text, and otherwise from its site. */
export class VideoTexts {
  private readonly shown = new Map<string, KeptText>()
  /** What the page waits for. */
  private forPage = new AbortController()

  constructor(
    private readonly options: Options,
    private readonly logs: Logs,
    private readonly readings: Readings,
    /** Hears the text that a video begins with. It may be a saved one. */
    private readonly onLoaded: (videoId: string, text: KeptText) => void,
  ) {}

  /** The page shows one text, so a new wish replaces the one before. */
  getForPage(input: RequestInput<'text:get'>): Promise<VideoTextReply> {
    this.stop()
    this.forPage = new AbortController()
    return this.get(input, this.forPage.signal)
  }

  stop(): void {
    this.forPage.abort()
  }

  async get(input: RequestInput<'text:get'>, signal: AbortSignal): Promise<VideoTextReply> {
    const { videoId, language } = input
    const known = this.known(videoId, language)
    const loaded = known ? { status: 'ok' as const, text: known } : await this.load(input, signal)
    if (loaded.status === 'failed') {
      const { message, others } = loaded
      return { status: 'failed', message, others }
    }
    if (loaded.status !== 'ok') return { status: loaded.status }
    if (!known && !language) this.onLoaded(videoId, loaded.text)
    const { text } = loaded
    const key = keyOf(videoId, text.track.id)
    this.shown.delete(key)
    this.shown.set(key, text)
    const [oldest] = this.shown.keys()
    if (this.shown.size > SHOWN) this.shown.delete(oldest!)
    return {
      status: 'ok',
      text: {
        ...text,
        paragraphs: text.paragraphs.map(({ seconds, text }) => ({ seconds, text })),
      },
    }
  }

  private known(videoId: string, language: string | undefined): KeptText | undefined {
    const kept = this.options.texts.get(videoId)
    if (kept && (!language || kept.track.id === language)) return kept
    return language ? this.shown.get(keyOf(videoId, language)) : undefined
  }

  /** Asks the site for it. */
  async load(
    { videoId, language }: RequestInput<'text:get'>,
    signal: AbortSignal,
  ): Promise<LoadedText> {
    // Only addresses that the user could paste as well.
    const { untestedSites, subtitleLanguages } = this.options.settings.get()
    const isNew = isUntested(videoId)
    const link = isNew ? checkAnyLink(linkTo(videoId)) : checkVideoLink(linkTo(videoId))
    if (!link.ok || (isNew && !untestedSites)) return { status: 'failed', message: NOT_ALLOWED }
    const found = await this.readings.lookUp(videoId, signal)
    if (!found) return { status: 'stopped' }
    if ('failure' in found) {
      const { failure } = found
      return { status: 'failed', message: failureInWords(failure), failure }
    }
    const tracks = found.details.subtitles
    const track = language
      ? tracks.find(({ id }) => id === language)
      : firstTrack(tracks, subtitleLanguages)
    return track ? this.loadTrack(found, track, signal) : { status: 'none' }
  }

  /** The same for a video that was just read. */
  async loadTrack(
    found: Pick<KnownVideo, 'details' | 'infoJson'>,
    track: SubtitleTrack,
    signal: AbortSignal,
  ): Promise<LoadedText> {
    const { title, subtitles: tracks } = found.details
    const paragraphs = await this.fetch(found, track, signal)
    if (signal.aborted) return { status: 'stopped' }
    return typeof paragraphs === 'string'
      ? { status: 'failed', message: paragraphs, others: { tracks, track } }
      : { status: 'ok', text: { title, tracks, track, paragraphs } }
  }

  async copy(input: RequestInput<'text:copy'>): Promise<TextOutcome> {
    const text = this.wanted(input)
    if (!text) return 'failed'
    return this.options.writeClipboard(text.text).then(
      () => 'done',
      () => 'failed',
    )
  }

  async save(input: RequestInput<'text:save'>): Promise<TextOutcome> {
    const text = this.wanted(input)
    if (!text) return 'failed'
    const name = `${shortName(text.title, LONGEST_NAME) || 'Text'}.txt`
    return this.options.saveText(name, text.text).then(
      (isSaved) => (isSaved ? 'done' : 'closed'),
      () => 'failed',
    )
  }

  private wanted({ videoId, language, words }: RequestInput<'text:copy'>) {
    const shown = this.shown.get(keyOf(videoId, language))
    return (
      shown && {
        title: `${shown.title} (${trackName(shown.track)})`,
        text: plainTextOf(paragraphsWith(shown.paragraphs, words)),
      }
    )
  }

  /** Answers with a message if that does not work. */
  private async fetch(
    { details: { id }, infoJson }: Pick<KnownVideo, 'details' | 'infoJson'>,
    track: SubtitleTrack,
    signal: AbortSignal,
  ): Promise<TimedParagraph[] | string> {
    const log = this.logs.open(id)
    let folder: string | undefined
    let stop: (() => void) | undefined
    try {
      const programs = await this.options.programs()
      folder = await createWorkFolder(this.options.settings.get().saveFolder)
      await writeFile(join(folder, INFO_FILE), infoJson)
      if (signal.aborted) return NOT_LOADED
      const how = {
        ...{ programs, video: { id }, workFolder: folder, log },
        onStart: (end: () => Promise<void>) => {
          stop = () => void end()
          signal.addEventListener('abort', stop, { once: true })
        },
      }
      const { files, refused } = await fetchSubtitles(how, { tracks: [track], embed: false })
      if (!files[0]) return refused.length > 0 ? ASKED_TOO_OFTEN : NOT_LOADED
      return paragraphsIn(await readFile(files[0].file, 'utf8'), track.isAutomatic)
    } catch (error) {
      log.write(errorText(error))
      return NOT_LOADED
    } finally {
      if (stop) signal.removeEventListener('abort', stop)
      if (folder) await rm(folder, { recursive: true, force: true }).catch(() => undefined)
      await log.close()
    }
  }
}

const keyOf = (videoId: string, language: string) => `${videoId} ${language}`
