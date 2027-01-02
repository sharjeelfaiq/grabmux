import { randomUUID } from 'node:crypto'
import { SYSTEM } from '@platform/system'
import type { RequestName } from '@shared/api'
import type { Database } from '@shared/backend/database/database'
import type { HistoryStore } from '@shared/backend/database/history'
import type { SettingsStore } from '@shared/backend/database/settings'
import type { Fetch } from '@shared/backend/engines/releases'
import { QUESTION } from '@shared/facts/usage/question'
import { stepSchema, type Sent, type Step } from '@shared/facts/usage/steps'
import type { UsageState } from '@shared/messages/usage/requests'
import { sendStep } from './send-step'
import { stepsOf } from './steps-of-request'
import { readRecord, saveRecord, type UsageRecord } from './usage-record'

const DAY_MS = 24 * 3_600_000
/** With more than that, the connection is too slow, and what comes then is thrown away. */
const MOST_WAITING = 20
/** So many of the last ones can be looked at. */
const MOST_SHOWN = 50

export interface UsageOptions {
  key: string
  address: string
  fetch: Fetch
  database: Database
  history: Pick<HistoryStore, 'count' | 'list'>
  settings: Pick<SettingsStore, 'get'>
  /** The version of Grabmux. */
  version: string
  now?: () => Date
}

/**
 * The only place that tells anybody how Grabmux is used, and only after a yes (GM-587). It takes nothing but the
 * steps in facts/usage/steps.ts. Whatever goes wrong here is never seen, and the step is thrown away.
 */
export class Usage {
  private record: UsageRecord | null = null
  /** The question came in this start, so it stays until it is answered. */
  private isAsking = false
  /** New at each start, and after a day at the latest. It is written nowhere. */
  private number: { text: string; madeAt: number } | null = null
  private waiting: Step[] = []
  /** What needs to be told only once in each start. */
  private readonly told = new Set<string>()
  private readonly sent: Sent[] = []
  private sending: AbortController | null = null
  private mayUse: () => boolean | Promise<boolean> = () => true

  constructor(private readonly options: UsageOptions) {}

  /** Nothing is sent while downloads have to wait for a connection that costs no data. */
  watch({ mayDownload }: { mayDownload: () => boolean | Promise<boolean> }): void {
    this.mayUse = mayDownload
  }

  state(): UsageState {
    const { answer, asked } = this.kept
    const isNew = asked === null || (answer !== null && asked !== QUESTION.version)
    return {
      isOn: this.isOn,
      asks:
        answer?.question !== QUESTION.version &&
        answer?.isYes !== false &&
        (isNew || this.isAsking) &&
        this.options.history.count >= QUESTION.after,
      sent: [...this.sent],
    }
  }

  asked(): void {
    this.isAsking = true
    this.keep({ asked: QUESTION.version })
  }

  answer(isYes: boolean): void {
    if (!isYes) this.stop()
    const answer = { isYes, day: this.today(), question: QUESTION.version }
    this.keep({ answer, asked: QUESTION.version })
  }

  /** What the page or the app has seen. Anything that is not in the list is refused. */
  note(step: unknown): void {
    try {
      if (!this.isOn) return
      const { data } = stepSchema.safeParse(step)
      if (!data || this.waiting.length >= MOST_WAITING) return
      if (data.step === 'opened' || data.step === 'function') {
        const name = JSON.stringify(data)
        if (this.told.has(name)) return
        this.told.add(name)
      }
      this.waiting.push(data)
      if (!this.sending) void this.sendAll()
    } catch {
      // The database cannot be read. Then there is no yes.
    }
  }

  /** What the page has asked for. That says what the person does. */
  heard(name: RequestName, input: unknown): void {
    try {
      if (!this.isOn) return
      for (const step of stepsOf(name, input, this.options.settings)) this.note(step)
    } catch {
      // As above.
    }
  }

  private get isOn(): boolean {
    const { answer } = this.kept
    return answer?.isYes === true && answer.question === QUESTION.version
  }

  /** At once, also in the middle of a request. */
  private stop(): void {
    this.waiting = []
    this.sending?.abort()
    this.sending = null
    this.number = null
    this.told.clear()
  }

  /** One after the other, so that they arrive in their order. */
  private async sendAll(): Promise<void> {
    const turn = new AbortController()
    this.sending = turn
    while (this.sending === turn) {
      const step = this.waiting.shift()
      if (step) await this.sendOne(step, turn.signal)
      else this.sending = null
    }
  }

  /** Never throws and never tries again. */
  private async sendOne(step: Step, stopped: AbortSignal): Promise<void> {
    try {
      if (!(await this.mayUse()) || stopped.aborted) return
      const sent = this.describe(step)
      const isOut = await sendStep(this.options, sent, stopped)
      if (isOut) this.sent.push(sent)
      if (this.sent.length > MOST_SHOWN) this.sent.shift()
    } catch {
      // The step is thrown away.
    }
  }

  private describe(step: Step): Sent {
    const now = this.now().getTime()
    if (!this.number || now - this.number.madeAt >= DAY_MS) {
      this.number = { text: randomUUID(), madeAt: now }
    }
    const week = now - this.kept.since < 7 * DAY_MS ? 'first' : 'later'
    return { step, system: SYSTEM, version: this.options.version, week, number: this.number.text }
  }

  private get kept(): UsageRecord {
    return (this.record ??= readRecord(this.options.database) ?? this.begin())
  }

  /** Whoever comes from an older version was here before. */
  private begin(): UsageRecord {
    const times = this.options.history.list().map(({ finishedAt }) => finishedAt)
    const since = times.reduce((first, time) => Math.min(first, time), this.now().getTime())
    const record = { since, asked: null, answer: null }
    saveRecord(this.options.database, record)
    return record
  }

  private keep(change: Partial<UsageRecord>): void {
    this.record = { ...this.kept, ...change }
    saveRecord(this.options.database, this.record)
  }

  private now(): Date {
    return this.options.now?.() ?? new Date()
  }

  /** In the time of the user, like 2027-1-2. */
  private today(): string {
    const now = this.now()
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-')
  }
}
