import type { QueueState } from '@shared/api'
import { explain, isAboutSite, type Failure } from '@shared/facts/problems/failures'
import { nameOfSite, siteOf } from '@shared/facts/sites/sites'
import { remind, reminderFor, reminderText, tryAgain, type NextStep } from './bot-check'

/** What the page Queue says about each site that refused while the others go on. */
export const blockedTexts = ({ blocked, items, stop, isRunning }: QueueState) =>
  blocked
    // The first one of them is the reason for the stop.
    .filter(({ site }) => !stop || site !== (stop.failure.site ?? 'youtube'))
    .map(({ site, failure, message }) => {
      const isWaiting = (item: QueueState['items'][number]) =>
        item.state === 'waiting' && siteOf(item.videoId) === site
      const count = items.filter(isWaiting).length
      const those = count === 1 ? 'Its video waits' : `Its ${count} videos wait`
      return { site, count, title: explain(failure.kind, site).title, message, those }
    })
    .filter(({ count }) => count > 0)
    .map(({ site, title, message, those }) => ({
      site,
      title,
      message: isRunning
        ? `${message} ${those} until the queue has ended. Then you can start it again.`
        : `${message} ${those} too.`,
    }))

/** Below the reason for the stop. */
export const stopNote = ({ kind, site = 'youtube' }: Failure): string =>
  isAboutSite(kind)
    ? `The queue stopped, because the next videos from ${nameOfSite(site)} would probably fail for the same reason. They keep their place.`
    : 'The queue stopped, because the next videos would probably fail for the same reason. They keep their place.'

/** What is offered beside the reason for the stop. */
export function stopOffer(
  queue: QueueState,
  failure: Failure,
  start: () => void,
): { note: string; step?: NextStep; again?: NextStep } {
  const { kind, site = 'youtube' } = failure
  const note = stopNote(failure)
  if (kind !== 'bot-check') return { note, step: { label: 'Start queue again', run: start } }
  const again = tryAgain(site, start)
  const reminder = reminderFor(queue, failure)
  if (reminder) return { note: `${note} ${reminderText(reminder)}`, again }
  return { note, step: { label: 'Remind me later', run: () => void remind(site) }, again }
}
