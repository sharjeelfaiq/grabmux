import type { DownloadEvent, Progress, QueueState } from '@shared/api'
import { choiceOf, findPreset } from '@shared/facts/video/preset'
import { withContainer, type QualityChoice } from '@shared/facts/video/quality'
import { FILE_GONE } from '@shared/facts/problems/same-words'
import { siteOf } from '@shared/facts/sites/sites'
import { SAVED_LOW } from '@shared/ui/sign-in/held-back'
import { SAVED_NOTES } from '@shared/ui/downloads/progress-text'
import { linkTo } from '@shared/facts/sites/video-link'
import type { Backend } from '@shared/backend/backend'
import type { SettingsStore } from '@shared/backend/database/settings'
import { errorText } from '@shared/backend/common/error-text'
import { hidePrivateText } from '@shared/backend/common/private-text'
import type { KnownVideo } from '@shared/backend/video/readings'
import { estimateSpaceNeeded } from '@shared/backend/video/estimate-size'
import { checkSaveFolder } from '../platform/saving'
import { problemOf, readOutside, STOPPED, type Problem } from './read-outside'

export interface Wish {
  link: string
  /** Without it, what the preset or Settings say. */
  quality?: QualityChoice | undefined
  /** The number of a preset. */
  preset?: string | undefined
  /** In place of the save folder from Settings. */
  folder?: string | undefined
  mayTryUntested?: boolean
  /** In place of the title. Only for one video, and never from an AI app. */
  name?: string | undefined
}

interface SavedVideo {
  title: string
  link: string
  file: string
  bytes: number
  /** What did not work, although the file is good. */
  notes: string[]
}

export interface SaveResult {
  saved: SavedVideo[]
  /** Missing when everything was saved. */
  problem?: Problem
}

export interface Around {
  backend: Backend
  settings: SettingsStore
  ownFolders: readonly string[]
}

const SEVERAL_VIDEOS: Problem = {
  kind: 'wrong-command',
  message: 'This link has several videos, and --name is for only one.',
}

type Item = QueueState['items'][number]
type Finished = Extract<DownloadEvent, { type: 'finished' }>

/** One link that is saved for someone who does not use the window. It takes its turn in the queue. */
export class OutsideSave {
  /** Of the video that is being saved, once it is known. */
  title: string | undefined
  progress: Progress | null = null
  /** Why it has not begun yet. */
  waitsFor: string | undefined
  note: string | undefined
  result: SaveResult | undefined
  readonly done: Promise<SaveResult>
  private readonly stopping = new AbortController()
  private readonly files = new Map<string, Finished>()
  /** The videos that are neither saved nor given up, by their number in the queue. */
  private readonly open = new Map<number, KnownVideo>()
  private readonly saved: SavedVideo[] = []
  private problem: Problem | undefined
  private jobId: string | null = null
  private end: () => void = () => undefined

  constructor(
    private readonly around: Around,
    private readonly wish: Wish,
    private readonly onChange: (save: OutsideSave) => void,
  ) {
    this.done = this.run()
      .catch((error: unknown): SaveResult => {
        const message = hidePrivateText(errorText(error))
        return { saved: this.saved, problem: { kind: 'unknown', message } }
      })
      .then((result) => (this.result = result))
  }

  /** Stops it and deletes its partial files. What was saved before stays. */
  async stop(): Promise<void> {
    this.stopping.abort()
    const { queue } = this.around.backend
    const ids = [...this.open.keys()]
    const running = queue
      .state()
      .items.find(({ id, state }) => state === 'running' && ids.includes(id))
    this.problem ??= STOPPED
    this.open.clear()
    for (const id of ids) if (id !== running?.id) queue.remove({ id })
    if (running) await queue.cancel({ id: running.id, keepPartialFiles: false })
    this.end()
    await this.done
  }

  hear(event: DownloadEvent): void {
    if (event.type === 'finished') this.files.set(event.jobId, event)
    if (event.type !== 'progress' || event.jobId !== this.jobId) return
    this.progress = event.progress
    this.onChange(this)
  }

  hearQueue(queue: QueueState): void {
    for (const [id, video] of this.open) {
      this.look(id, video, queue)
    }
    if (this.open.size === 0) this.end()
  }

  private async run(): Promise<SaveResult> {
    const { backend, settings, ownFolders } = this.around
    const { link, folder, name, mayTryUntested = false } = this.wish
    const { signal } = this.stopping
    const failed = (problem: Problem): SaveResult => ({ saved: [], problem })
    const read = await readOutside(this.around, link, { mayTryUntested, signal })
    if (!read.ok) return failed(read.problem)
    const { videos, note } = read
    this.note = note
    if (name && videos.length > 1) return failed(SEVERAL_VIDEOS)
    const saved = settings.get()
    const usual = choiceOf(saved, findPreset(saved, this.wish.preset ?? saved.defaultPreset))
    const chosen = this.wish.quality
      ? withContainer(this.wish.quality, saved.defaultContainer)
      : usual.quality
    const quality = name ? { ...chosen, name } : chosen
    if (folder !== undefined) {
      // Later a wrong folder would stop the whole queue, also what the user is saving in the window.
      const sizes = videos.map(({ details }) => estimateSpaceNeeded(details, quality) ?? 0)
      const room = sizes.reduce((sum, size) => sum + size, 0)
      const check = await checkSaveFolder(folder, room, ownFolders)
      if (!check.ok) return failed({ kind: check.problem, message: check.message })
    }
    if (signal.aborted) return failed(STOPPED)

    const { queue } = backend
    const { subtitles } = usual
    const isBusy = backend.isDownloading
    const wish = { quality, subtitles, folder, start: true, isFromOutside: true }
    const ids = queue.additions.addRead(videos, wish)
    ids.forEach((id, place) => this.open.set(id, videos[place]!))
    this.title = name ?? videos[0]!.details.title
    if (isBusy) this.waitsFor = 'Waiting for another download.'
    this.onChange(this)
    const ended = new Promise<void>((done) => (this.end = done))
    // It may have begun already.
    this.hearQueue(queue.state())
    await ended
    return { saved: this.saved, ...(this.problem && { problem: this.problem }) }
  }

  /** Finds out what became of one of them. */
  private look(id: number, video: KnownVideo, queue: QueueState): void {
    const item = queue.items.find((item) => item.id === id)
    if (!item) return this.giveUp(id, { kind: 'stopped', message: 'It was stopped in Grabmux.' })
    if (item.state === 'done') return this.keep(item, video)
    if (item.state === 'failed') {
      const kind = item.failure ?? 'unknown'
      return this.giveUp(id, problemOf({ kind, site: siteOf(item.videoId), log: item.log }))
    }
    if (item.state === 'running') {
      const { title } = item
      if (item.jobId === this.jobId && this.title === title) return
      this.jobId = item.jobId
      this.progress = null
      this.title = title
      // Before that, a download that began without the queue may still go first.
      if (item.jobId !== null) this.waitsFor = undefined
      return this.onChange(this)
    }
    const refused = queue.blocked.find(({ site }) => site === siteOf(item.videoId)) ?? queue.stop
    if (refused) return this.takeOut(id, problemOf(refused.failure, refused.message))
    if (!item.isStarted) {
      return this.takeOut(id, { kind: 'paused', message: 'The downloads were paused in Grabmux.' })
    }
    if (queue.hold && this.waitsFor !== queue.hold.message) {
      this.waitsFor = queue.hold.message
      this.onChange(this)
    }
  }

  private keep(item: Item, { details }: KnownVideo): void {
    const { id, jobId, notes, missingSubtitles, isHeldBack } = item
    this.open.delete(id)
    const found = this.files.get(jobId ?? '')
    if (!found) return this.giveUp(id, { kind: 'unknown', message: FILE_GONE })
    const missing = missingSubtitles.length > 0 && 'Not all of its subtitles could be saved.'
    this.saved.push({
      title: item.title,
      link: linkTo(details.id),
      file: found.file,
      bytes: found.bytes,
      notes: [
        ...notes.map((note) => SAVED_NOTES[note]),
        ...(missing ? [missing] : []),
        ...(isHeldBack ? [SAVED_LOW] : []),
      ],
    })
    this.onChange(this)
  }

  private giveUp(id: number, problem: Problem): void {
    this.open.delete(id)
    this.problem ??= problem
  }

  /** It would wait in the window, although whoever wanted it was told that it was not saved. */
  private takeOut(id: number, problem: Problem): void {
    this.giveUp(id, problem)
    this.around.backend.queue.remove({ id })
  }
}
