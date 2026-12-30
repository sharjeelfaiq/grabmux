import type { QueueState, RequestInput } from '@shared/api'
import { nameOfSite, siteOf, type Site } from '@shared/facts/sites/sites'
import type { SettingsStore } from '@shared/backend/database/settings'
import type { Notice } from '@shared/backend/app/notices'
import type { SavedQueueItem } from './queue-store'

const HOUR = 60 * 60 * 1000
const WAIT_MS = 4 * HOUR
/** Nobody is reminded at night. */
const MORNING = 9
const EVENING = 22
/** A timer for hours would stand still while the device sleeps. */
const TICK_MS = 10_000

type Reminder = NonNullable<QueueState['reminders']>[number]

interface ReminderParts {
  settings: Pick<SettingsStore, 'botChecks' | 'whenBotChecksChange'>
  items: () => Pick<SavedQueueItem, 'state' | 'videoId'>[]
  onChange: () => void
  notify: (notice: Notice) => void
  remindsWhenClosed?: boolean
  /** Replaced in tests. */
  now?: () => number
}

/** Some hours from now, or the next morning. */
export function reminderTime(now: number): number {
  const at = new Date(now + WAIT_MS)
  const hour = at.getHours()
  if (hour >= MORNING && hour < EVENING) return at.getTime()
  if (hour >= EVENING) at.setDate(at.getDate() + 1)
  return at.setHours(MORNING, 0, 0, 0)
}

/** Reminds the user of videos that wait after a bot check. It never asks a site anything. */
export class Reminders {
  private timer: ReturnType<typeof setInterval> | undefined
  private readonly now: () => number

  constructor(private readonly parts: ReminderParts) {
    this.now = parts.now ?? Date.now
    // The system has told the user already. Otherwise it is told soon, and once.
    if (parts.remindsWhenClosed) {
      for (const { site, isDue } of this.list()) if (isDue) this.change(site, { isReminded: true })
    }
    parts.settings.whenBotChecksChange = () => {
      this.watch()
      parts.onChange()
    }
    this.watch()
  }

  /** Without a video that waits, there is nothing to say. */
  list(): Reminder[] {
    const { settings, items } = this.parts
    const checks = settings.botChecks
    const waiting = items().filter(({ state }) => state === 'waiting')
    return [...new Set(waiting.map(({ videoId }) => siteOf(videoId)))].flatMap((site) => {
      const at = checks[site]?.remindAt
      return at === undefined ? [] : { site, at, isDue: at <= this.now() }
    })
  }

  set({ site, isWanted }: RequestInput<'queue:remind'>): void {
    const remindAt = isWanted ? reminderTime(this.now()) : undefined
    this.change(site, { remindAt, isReminded: undefined })
  }

  /** Looks at the clock. The system calls it too, when it has woken Grabmux for this. */
  look(): void {
    const { settings, notify } = this.parts
    for (const { site, isDue } of this.list()) {
      if (!isDue || settings.botChecks[site]?.isReminded) continue
      // First, so that nobody is told twice.
      this.change(site, { isReminded: true })
      notify({ ...reminderNotice(site), page: 'queue', moment: 'A reminder is due' })
    }
  }

  close(): void {
    this.parts.settings.whenBotChecksChange = () => undefined
    clearInterval(this.timer)
  }

  /** Looks at the clock only while someone wants to be reminded. */
  private watch(): void {
    clearInterval(this.timer)
    const checks = Object.values(this.parts.settings.botChecks)
    if (checks.some((check) => check?.remindAt !== undefined && !check.isReminded))
      this.timer = setInterval(() => this.look(), TICK_MS)
  }

  private change(
    site: Site,
    change: { remindAt?: number | undefined; isReminded?: true | undefined },
  ) {
    const { settings } = this.parts
    const known = settings.botChecks[site] ?? { at: this.now() }
    settings.botChecks = { ...settings.botChecks, [site]: { ...known, ...change } }
  }
}

/** Android shows it by itself when Grabmux is closed. */
export const reminderNotice = (site: Site) => ({
  title: `Your videos from ${nameOfSite(site)} are waiting`,
  body: 'Open Grabmux when you want to try them again.',
})
