import { randomUUID } from 'node:crypto'
import type { QualityChoice } from '@shared/quality'
import type { Outside } from '../outside/outside'
import type { OutsideSave } from '../outside/outside-save'
import { readOutside } from '../outside/read-outside'
import { presetNamed, videoFacts } from '../outside/video-facts'
import { plain } from '../terminal/plain'

const HOUR = 60 * 60 * 1000
/** An AI app can repeat a mistake very quickly, and sites block who asks too often. */
const MOST_IN_AN_HOUR = 40
const MOST_AT_ONCE = 5
/** Those that are over are forgotten one after the other. */
const REMEMBERED = 50
/** Long enough to hear about a video that cannot be saved, and shorter than an AI app waits. */
const FIRST_ANSWER_MS = 25_000
const LONGEST_TITLE = 200

/** Says why not, in words that the AI app can pass on to the user. */
export class Refusal extends Error {}

interface AiSave {
  id: string
  save: OutsideSave
}

/**
 * Characters that nobody sees, but an AI app reads. The two that Persian, Hindi and emojis need to join
 * letters stay.
 */
const UNSEEN = /[\u00ad\u180e\u200b\u2060-\u2064\ufeff\u{e0000}-\u{e0fff}]/gu
export const seen = (text: string) => plain(text.replace(UNSEEN, ''))

/** Text that strangers wrote. It may try to give orders to the AI app. */
export const strange = (text: string) => seen(text).slice(0, LONGEST_TITLE)

/** Everything that AI apps may do. They choose neither the folder nor anything in Settings. */
export class AiSaves {
  private readonly saves = new Map<string, AiSave>()

  constructor(
    private readonly outside: Outside,
    private readonly now: () => number = Date.now,
  ) {}

  /** The user can switch it off at any time. */
  checkAllowed(): void {
    if (this.outside.around.settings.get().aiApps) return
    throw new Refusal(
      'The user has not allowed AI apps to use Grabmux. They can switch this on in the settings of Grabmux.',
    )
  }

  async read(link: string) {
    this.count()
    const signal = AbortSignal.timeout(2 * 60 * 1000)
    const read = await readOutside(this.outside.around, link, { signal })
    if (!read.ok) throw new Refusal(read.problem.message)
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
      throw new Refusal('The user has no preset with this name in Grabmux. Ask them for its name.')
    }
    const running = [...this.saves.values()].filter(({ save }) => !save.result)
    if (running.length >= MOST_AT_ONCE) {
      throw new Refusal(
        `Grabmux is already saving ${MOST_AT_ONCE} videos for AI apps. Wait until one of them has ended.`,
      )
    }
    this.count()
    let begin = () => {}
    const begun = new Promise<void>((done) => (begin = done))
    const save = this.outside.save({ link, quality, preset: preset?.id }, begin)
    const one: AiSave = { id: randomUUID().slice(0, 8), save }
    this.saves.set(one.id, one)
    const old = [...this.saves.values()].find(({ save }) => save.result)
    if (old && this.saves.size > REMEMBERED) this.saves.delete(old.id)
    let limit: NodeJS.Timeout | undefined
    const patience = new Promise<void>((done) => (limit = setTimeout(done, FIRST_ANSWER_MS)))
    await Promise.race([begun, save.done, patience])
    clearTimeout(limit)
    return one
  }

  find(id: string): AiSave {
    const found = this.saves.get(id)
    if (found) return found
    throw new Refusal(
      'Grabmux does not know this number any more. The user can see what was saved in the window of Grabmux.',
    )
  }

  async stop(id: string): Promise<AiSave> {
    const one = this.find(id)
    if (!one.save.result) await one.save.stop()
    return one
  }

  /** What the AI app hears about it. */
  describe({ id, save }: AiSave) {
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
      message: problem?.message ?? (notes || null),
    }
  }

  /** Remembered in the database, so that closing Grabmux does not begin a new hour. */
  count(): void {
    const { settings } = this.outside.around
    const now = this.now()
    const lately = settings.aiRequests.filter((at) => at <= now && now - at < HOUR)
    if (lately.length >= MOST_IN_AN_HOUR) {
      const minutes = Math.ceil((lately[0]! + HOUR - now) / 60_000)
      throw new Refusal(
        `AI apps may read or save ${MOST_IN_AN_HOUR} videos in an hour with Grabmux, so that no site blocks the user. Try again in ${minutes} min.`,
      )
    }
    settings.aiRequests = [...lately, now]
  }
}
