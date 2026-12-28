import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { RequestInput, TextOutcome, VideoTextReply } from '@shared/api'
import { failureInWords } from '@shared/facts/problems/failures'
import { isUntested } from '@shared/facts/sites/sites'
import { trackName, type SubtitleTrack } from '@shared/facts/text/subtitles'
import { checkAnyLink } from '@shared/facts/sites/untested-link'
import { checkVideoLink, linkTo } from '@shared/facts/sites/video-link'
import {
  firstTrack,
  paragraphsWith,
  plainTextOf,
  type Paragraph,
} from '@shared/facts/text/video-text'
import { errorText } from '@shared/backend/common/error-text'
import type { Logs } from '@shared/backend/problems/logs'
import type { BackendOptions } from '@shared/backend/options'
import { createWorkFolder } from '@shared/backend/files/folders'
import { INFO_FILE } from '@shared/backend/engines/yt-dlp'
import { shortName } from '@shared/backend/files/file-name'
import { paragraphsIn } from './paragraphs'
import { fetchSubtitles } from './subtitles'
import type { KnownVideo, Readings } from '@shared/backend/video/readings'

/** The user can go back to another language without asking the site again. */
const KEPT = 6
const LONGEST_NAME = 120
const NOT_LOADED = 'The site did not give out the text. Try again later.'
const NOT_ALLOWED = 'Other websites are switched off in Settings under Internet.'
const ASKED_TOO_OFTEN = 'The site was asked for subtitles too often. Try again later.'

type Options = Pick<BackendOptions, 'programs' | 'settings' | 'saveText' | 'writeClipboard'>

/** Reads what is said in a video from the subtitles that its site has. It is never saved by itself. */
export class VideoTexts {
  private readonly kept = new Map<string, { title: string; paragraphs: Paragraph[] }>()
  /** What the page waits for. */
  private forPage = new AbortController()

  constructor(
    private readonly options: Options,
    private readonly logs: Logs,
    private readonly readings: Readings,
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

  async get(
    { videoId, language }: RequestInput<'text:get'>,
    signal: AbortSignal,
  ): Promise<VideoTextReply> {
    // Only addresses that the user could paste as well.
    const { untestedSites, subtitleLanguages } = this.options.settings.get()
    const isNew = isUntested(videoId)
    const link = isNew ? checkAnyLink(linkTo(videoId)) : checkVideoLink(linkTo(videoId))
    if (!link.ok || (isNew && !untestedSites)) return { status: 'failed', message: NOT_ALLOWED }
    const found = await this.readings.lookUp(videoId, signal)
    if (!found) return { status: 'stopped' }
    if ('failure' in found) return { status: 'failed', message: failureInWords(found.failure) }
    const { title, subtitles: tracks } = found.details
    const track = language
      ? tracks.find(({ id }) => id === language)
      : firstTrack(tracks, subtitleLanguages)
    if (!track) return { status: 'none' }
    const key = keyOf(videoId, track.id)
    const paragraphs = this.kept.get(key)?.paragraphs ?? (await this.fetch(found, track, signal))
    if (signal.aborted) return { status: 'stopped' }
    if (typeof paragraphs === 'string') {
      return { status: 'failed', message: paragraphs, others: { tracks, track } }
    }
    this.kept.delete(key)
    this.kept.set(key, { title: `${title} (${trackName(track)})`, paragraphs })
    const [oldest] = this.kept.keys()
    if (this.kept.size > KEPT) this.kept.delete(oldest!)
    return { status: 'ok', text: { title, tracks, track, paragraphs } }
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
    const kept = this.kept.get(keyOf(videoId, language))
    return kept && { title: kept.title, text: plainTextOf(paragraphsWith(kept.paragraphs, words)) }
  }

  /** Answers with a message if that does not work. */
  private async fetch(
    { details: { id }, infoJson }: KnownVideo,
    track: SubtitleTrack,
    signal: AbortSignal,
  ): Promise<Paragraph[] | string> {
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
