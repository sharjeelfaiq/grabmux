import type { QueueState } from '@shared/api'
import { clockText } from '@shared/ui/common/date-text'
import { words } from '@shared/ui/common/words'

/** What is said about downloads that were cut off. */
export function cutOffTexts({ at, by }: NonNullable<QueueState['cutOff']>) {
  const when = clockText(at)
  const messages = {
    system: `Your ${words.thisDevice} stopped Grabmux ${when}.`,
    crash: `Grabmux crashed ${when}.`,
    unknown: `Grabmux was stopped ${when}.`,
  }
  return {
    message: messages[by],
    note: 'Not everything was saved by then. What was downloaded is still there.',
  }
}
