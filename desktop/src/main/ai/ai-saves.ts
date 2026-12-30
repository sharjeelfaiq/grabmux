import { randomUUID } from 'node:crypto'
import type { AiSaveState } from '@shared/backend/database/ai-saves'
import type { QualityChoice } from '@shared/facts/video/quality'
import { checkVideoLink } from '@shared/facts/sites/video-link'
import type { Outside } from '../outside/outside'
import type { OutsideSave } from '../outside/outside-save'
import { readOutside } from '../outside/read-outside'
import { presetNamed, videoFacts } from '../outside/video-facts'
import type { AiRules } from './ai-rules'
import { LongReads } from './long-reads'
import { Refusal } from './refusal'
import { strange } from './strangers'

const DAY = 24 * 60 * 60 * 1000
const MOST_AT_ONCE = 5
/** Those that are over are forgotten one after the other. */
const REMEMBERED = 50
/** Long enough to hear about a video that cannot be saved, and shorter than an AI app waits. */
const FIRST_ANSWER_MS = 25_000

interface AiSave {
  id: string
  /** Null for a link that is no video. */
  videoId: string | null
  save: OutsideSave
}

/** What AI apps read and save. They choose neither the folder nor anything in Settings. */
export class AiSaves {
  private readonly saves = new Map<string, AiSave>()
  private readonly reads = new LongReads<Awaited<ReturnType<AiSaves['readNow']>>>()

  constructor(
    private readonly outside: Outside,
    private readonly rules: AiRules,
    private readonly now: () => number = Date.now,
  ) {}

  read(link: string) {
    return this.reads.ask(link, () => this.readNow(link))
  }

  private async readNow(link: string) {
    this.rules.count()
    const read = await readOutside(this.outside.around, link, { signal: this.rules.patience() })
    if (!read.ok) throw new Refusal(read.problem.forAi ?? read.problem.message, read.problem.kind)
    this.rules.note('read', read.videos[0]!.details.title)
    return read.videos.map(videoFacts).map(({ title, channel, ...facts }) => {
      return { title: strange(title), channel: strange(channel), ...facts }
    })
  }

  async start(
    link: string,
    quality: QualityChoice | undefined,
    presetName?: string,
  ): Promise<AiSave> {
    const preset =
      presetName === undefined
        ? undefined
        : presetNamed(this.outside.around.settings.get().presets, presetName)
    if (presetName !== undefined && !preset) {
      throw new Refusal(
        'The user has no preset with this name in Grabmux. Ask them for its name.',
        'no-preset',
      )
    }
    if (this.running.length >= MOST_AT_ONCE) {
      throw new Refusal(
        `Grabmux is already saving ${MOST_AT_ONCE} videos for AI apps. Wait until one of them has ended.`,
        'too-many',
      )
    }
    this.rules.count()
    let begin = () => {}
    const begun = new Promise<void>((done) => (begin = done))
    const save = this.outside.save({ link, quality, preset: preset?.id }, begin)
    const checked = checkVideoLink(link)
    const videoId = checked.ok ? checked.id : null
    const one: AiSave = { id: randomUUID().slice(0, 8), videoId, save }
    this.saves.set(one.id, one)
    this.keep(one)
    // While Grabmux closes, the settings may be closed already. Then look() says what happened.
    save.done.then(() => this.keep(one)).catch(() => undefined)
    const old = [...this.saves.values()].find(({ save }) => save.result)
    if (old && this.saves.size > REMEMBERED) this.saves.delete(old.id)
    let limit: NodeJS.Timeout | undefined
    const patience = new Promise<void>((done) => (limit = setTimeout(done, FIRST_ANSWER_MS)))
    await Promise.race([begun, save.done, patience])
    clearTimeout(limit)
    // Now with its title.
    this.keep(one)
    this.rules.note('save', save.title ?? link)
    return one
  }

  /** Also after Grabmux was closed, for a day. */
  async look(id: string): Promise<AiSaveState> {
    const one = this.saves.get(id)
    if (one) return this.describe(one)
    const kept = this.outside.around.settings.aiSaves.find(({ save }) => save.id === id)
    if (!kept || this.now() - kept.at > DAY) {
      throw new Refusal(
        'Grabmux does not know this number any more. The user can see what was saved in the window of Grabmux.',
        'unknown-id',
      )
    }
    const { save, videoId } = kept
    if (!/^(reading|waiting|saving)$/.test(save.state)) return save
    // The user may have continued it since then.
    const saved = (await this.outside.around.backend['history:get']()).find(
      (video) => video.videoId === videoId && video.finishedAt >= kept.at,
    )
    if (saved)
      return {
        ...save,
        state: 'saved',
        percent: 100,
        files: [saved.file],
        message: null,
        problem: null,
      }
    const message =
      'Grabmux was closed before this was finished. The user can continue it there, or ask you to save it again.'
    return { ...save, state: 'not saved', percent: null, message, problem: 'closed' }
  }

  async stop(id: string): Promise<AiSaveState> {
    const one = this.saves.get(id)
    if (one && !one.save.result) {
      await one.save.stop()
      this.rules.note('stop', one.save.title ?? '')
    }
    return this.look(id)
  }

  /** What is being saved now. */
  get running(): AiSave[] {
    return [...this.saves.values()].filter(({ save }) => !save.result)
  }

  /** The user has had enough of it. */
  async stopAll(): Promise<void> {
    await Promise.all(this.running.map(({ save }) => save.stop()))
  }

  /** The number must mean something after the next start, too. */
  private keep(one: AiSave): void {
    const { settings } = this.outside.around
    const now = this.now()
    const others = settings.aiSaves.filter(
      ({ at, save }) => save.id !== one.id && at <= now && now - at < DAY,
    )
    settings.aiSaves = [
      ...others.slice(1 - REMEMBERED),
      { at: now, videoId: one.videoId, save: this.describe(one) },
    ]
  }

  /** What the AI app hears about it. */
  describe({ id, save }: AiSave): AiSaveState {
    const { result, progress, title, waitsFor } = save
    const about = { id, title: title === undefined ? null : strange(title) }
    if (!result) {
      const state = waitsFor ? 'waiting' : title === undefined ? 'reading' : 'saving'
      return {
        ...about,
        state,
        percent: progress?.percent ?? null,
        files: [],
        message: waitsFor ?? save.note ?? null,
        problem: null,
      }
    }
    const { saved, problem } = result
    const state = !problem ? 'saved' : problem.kind === 'stopped' ? 'stopped' : 'not saved'
    const notes = [save.note, ...saved.flatMap(({ notes }) => notes)].filter(Boolean).join(' ')
    return {
      ...about,
      state,
      percent: problem ? null : 100,
      files: saved.map(({ file }) => file),
      message: problem?.forAi ?? problem?.message ?? (notes || null),
      problem: problem?.kind ?? null,
    }
  }
}
