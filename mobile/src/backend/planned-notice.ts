import type { QueueState } from '@shared/api'
import { clockText } from '@shared/ui/common/date-text'
import engine from '../../modules/grabmux-engine'

/** Shows in a notification that Grabmux waits for a stream, also while it is not open. */
export class PlannedNotice {
  private said: string | null = null

  update({ planned = [] }: QueueState, isWorking: boolean): void {
    const [first, ...others] = planned
      .filter(({ phase }) => phase !== 'over')
      .sort((one, other) => one.startsAt - other.startsAt)
    const more = others.length > 0 ? `, and ${others.length} more` : ''
    // While Grabmux works, Android shows the notification of that work.
    const text = first && !isWorking ? `${first.title}, ${clockText(first.startsAt)}${more}` : null
    if (text === this.said) return
    this.said = text
    void engine.showWaiting(text).catch(() => undefined)
  }
}
