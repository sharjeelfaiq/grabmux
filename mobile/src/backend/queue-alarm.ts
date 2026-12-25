import type { QueueSchedule } from '@shared/api'
import { AppState } from 'react-native'
import engine from '../../modules/grabmux-engine'

/** Lets Android call Grabmux at the time that the user chose for the queue. */
export class QueueAlarm {
  private at: number | null = null

  constructor(
    /** Starts the queue, if it is time. Answers whether something is being saved now. */
    private readonly start: () => boolean,
  ) {
    engine.addListener('onAlarm', ({ mayStart }) => {
      if (mayStart || AppState.currentState === 'active') return this.ring()
      void engine.remindOfQueue().catch(() => undefined)
    })
  }

  update(schedule: QueueSchedule | undefined): void {
    const at = schedule?.phase === 'waiting' ? schedule.startAt : null
    if (at === this.at) return
    this.at = at
    this.set()
  }

  /** Android forgets exact alarms when the user takes the permission back. */
  setAgain(): void {
    if (this.at !== null) this.set()
  }

  /** Android has begun the work with a notification. Without a download, it has to end. */
  ring(): void {
    if (!this.start()) void engine.endWork().catch(() => undefined)
  }

  private set(): void {
    void engine.setQueueAlarm(this.at).catch(() => undefined)
  }
}
