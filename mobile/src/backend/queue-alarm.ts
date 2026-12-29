import type { QueueState, Settings } from '@shared/api'
import { reminderNotice } from '@shared/backend/queue/reminders'
import { AWAKE_BEFORE_MS } from '@platform/system'
import { MOMENTS, type Sound } from '@shared/facts/app/sounds'
import { AppState } from 'react-native'
import engine from '../../modules/grabmux-engine'

const QUEUE = {
  title: 'The queue starts',
  reminder: 'Your queue can start now',
  body: 'Open Grabmux and press Start now.',
}
const STREAM = {
  title: 'Looking for a stream',
  reminder: 'It is time for a stream or premiere',
  body: 'Open Grabmux to go on.',
}

const LISTS = {
  title: 'Looking for new videos',
  reminder: 'It is time to look for new videos',
  body: 'Open Grabmux to go on.',
}

/** What Android shows by itself, when Grabmux is closed or may not begin. */
const LATER = MOMENTS['Android lets nothing begin or go on until Grabmux is opened']
const REMINDER = MOMENTS['A reminder is due']

/** Lets Android call Grabmux at the time of the queue, of a stream or of the lists that it follows. */
export class QueueAlarm {
  private alarm: (typeof QUEUE & { at: number }) | null = null
  private reminders: NonNullable<QueueState['reminders']> = []
  /** Undefined when Android has to be told once more. */
  private remindsAt: number | null | undefined = null

  constructor(
    /** Begins what is due. Answers whether there is work now. */
    private readonly start: () => boolean,
    /** When Grabmux looks for a stream again. */
    private readonly nextLook: () => number | undefined,
    /** When it looks for new videos in the lists of the user. */
    private readonly nextCheck: () => number | undefined,
    private readonly settings: () => Pick<Settings, 'notifications' | 'sounds'>,
  ) {
    // Grabmux itself finds out what is due.
    engine.addListener('onReminder', () => void this.start())
    engine.addListener('onAlarm', ({ mayStart }) => {
      if (mayStart || AppState.currentState === 'active') return this.ring()
      const { reminder, body } = this.alarm ?? QUEUE
      void engine.notify(reminder, body, 'queue', this.heard(LATER), null).catch(() => undefined)
    })
  }

  update({ schedule, reminders = [] }: QueueState): void {
    this.reminders = reminders
    this.setReminder()
    const look = this.nextLook()
    const alarms: NonNullable<typeof this.alarm>[] = []
    if (schedule?.phase === 'waiting') alarms.push({ at: schedule.startAt, ...QUEUE })
    // For a shorter time, Grabmux stays awake.
    if (look !== undefined && look - Date.now() > AWAKE_BEFORE_MS)
      alarms.push({ at: look, ...STREAM })
    const check = this.nextCheck()
    if (check !== undefined && check > Date.now()) alarms.push({ at: check, ...LISTS })
    const [first = null] = alarms.sort((one, other) => one.at - other.at)
    if (first?.at === this.alarm?.at) return
    this.alarm = first
    this.set()
  }

  /** Android forgets exact alarms when the user takes the permission back. The settings may be others too. */
  setAgain(): void {
    if (this.alarm) this.set()
    this.remindsAt = undefined
    this.setReminder()
  }

  /** Android has begun the work with a notification. Without a download, it has to end. */
  ring(): void {
    if (!this.start()) void engine.endWork().catch(() => undefined)
  }

  private setReminder(): void {
    const [next] = this.reminders
      .filter(({ isDue }) => !isDue && this.settings().notifications)
      .sort((one, other) => one.at - other.at)
    if ((next?.at ?? null) === this.remindsAt) return
    this.remindsAt = next?.at ?? null
    const { title, body } = reminderNotice(next?.site ?? 'youtube')
    void engine
      .setReminder(this.remindsAt, title, body, this.heard(REMINDER))
      .catch(() => undefined)
  }

  private heard(sound: Sound): Sound | null {
    return this.settings().sounds ? sound : null
  }

  private set(): void {
    const { title, reminder, body } = this.alarm ?? QUEUE
    const at = this.alarm?.at ?? null
    void engine.setAlarm(at, title, reminder, body, this.heard(LATER)).catch(() => undefined)
  }
}
