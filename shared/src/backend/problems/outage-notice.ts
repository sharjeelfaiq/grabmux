import { isOver, readNotice, type Outage, type OutageNews } from '@shared/facts/problems/outage'
import type { Database } from '@shared/backend/database/database'
import type { Fetch } from '@shared/backend/engines/releases'
import { compareVersions } from '@shared/backend/engines/version'

/** The same for everyone, and nothing is added to it. */
export const NOTICE_ADDRESS =
  'https://raw.githubusercontent.com/sharjeelfaiq/grabmux/main/notice.json'
/** GitHub keeps its answer for as long. */
const ASK_AGAIN_MS = 5 * 60_000
/** Beside the settings of the user. SettingsStore leaves out names that it does not know. */
const CLOSED = 'closedOutage'

interface OutageNoticeOptions {
  system: 'windows' | 'android'
  fetch: Fetch
  database: Database
  /** The version of Grabmux. */
  version: string
  /** The version of yt-dlp in use. */
  engine: () => Promise<string>
  now?: () => Date
}

/** Knows whether there is a problem that everyone has. Without an answer, it says nothing. */
export class OutageNotice {
  private outage: Outage | null = null
  private answeredAt = 0
  private asking: Promise<void> | undefined

  constructor(private readonly options: OutageNoticeOptions) {}

  /** Asked at the start and after a failed download. Never throws. */
  async get(): Promise<OutageNews | null> {
    if (this.now().getTime() - this.answeredAt >= ASK_AGAIN_MS) {
      this.asking ??= this.ask()
        .catch(() => undefined)
        .finally(() => (this.asking = undefined))
      await this.asking
    }
    const { outage } = this
    if (!outage || isOver(outage, this.now())) return null
    const { id, site, fails, since, failures, fixedIn } = outage
    const appFix = fixedIn[this.options.system]
    if (appFix && compareVersions(this.options.version, appFix) >= 0) return null
    if (fixedIn.engine) {
      const engine = await this.options.engine().catch(() => undefined)
      if (engine && compareVersions(engine, fixedIn.engine) >= 0) return null
    }
    const newer = fixedIn.engine ?? appFix
    const name = fixedIn.engine ? 'engine' : 'app'
    const fix = newer ? ({ name, version: newer } as const) : null
    return { id, site, fails, since, failures, fix, isClosed: this.closed() === id }
  }

  close(id: string): void {
    this.options.database
      .prepare(
        'INSERT INTO settings VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
      )
      .run(CLOSED, JSON.stringify(id))
  }

  private closed(): string | undefined {
    const { database } = this.options
    const saved = database.prepare('SELECT value FROM settings WHERE key = ?').pluck().get(CLOSED)
    return saved === undefined ? undefined : (JSON.parse(saved as string) as string)
  }

  private async ask(): Promise<void> {
    const response = await this.options.fetch(NOTICE_ADDRESS, {
      headers: { 'User-Agent': 'Grabmux' },
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    })
    // Anything else is a problem of the connection or of GitHub, so what is known stays.
    if (!response.ok && response.status !== 404) return
    this.outage = response.ok ? readNotice(await response.text()) : null
    this.answeredAt = this.now().getTime()
  }

  private now(): Date {
    return this.options.now?.() ?? new Date()
  }
}
