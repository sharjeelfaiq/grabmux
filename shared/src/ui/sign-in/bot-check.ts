import '@shared/ui/common/grabmux'
import type { QueueState } from '@shared/api'
import { countVideos } from '@shared/common/count-videos'
import { spareAccount, type Failure } from '@shared/facts/problems/failures'
import { nameOfSite, siteOf, type Site } from '@shared/facts/sites/sites'
import { checkVideoLink, linkTo } from '@shared/facts/sites/video-link'
import { create } from 'zustand'
import { clockText } from '@shared/ui/common/date-text'
import type { DownloadChoice } from '@shared/ui/video/choices'
import { words } from '@shared/ui/common/words'

type Reminder = NonNullable<QueueState['reminders']>[number]

/** One thing to do. */
export interface NextStep {
  label: string
  run: () => void
}

const useProblemStore = create<{ problem: string | null }>(() => ({ problem: null }))

/** Puts the reminder on or takes it back. Answers whether that worked. */
export async function remind(site: Site, isWanted = true): Promise<boolean> {
  try {
    await grabmux.remindOfQueue({ site, isWanted })
    useProblemStore.setState({ problem: null })
    return true
  } catch {
    useProblemStore.setState({ problem: 'The reminder could not be saved. Try again.' })
    return false
  }
}

/** Keeps the video of a link in the queue. Nothing is asked for it. */
export async function keepLink(link: string, preset?: string | null): Promise<void> {
  await grabmux.addLinksToQueue({ links: [link], ...(preset && { preset }) })
}

/** The same with the quality that was chosen, if its details are still known. */
export async function keepVideo(videoId: string, choice: DownloadChoice): Promise<void> {
  const reply = await grabmux.addToQueue({ videoId, ...choice })
  if (!reply.ok) await keepLink(linkTo(videoId))
}

/** Whether a link is one video that can wait in the queue. */
export const canKeep = (link: string): boolean => checkVideoLink(link).ok

/** The user decides to ask a site again that asked for proof. */
export const tryAgain = (site: Site = 'youtube', run: () => void): NextStep => ({
  label: 'Try again',
  run: () => void grabmux.forgetBotCheck({ site }).then(run, run),
})

/** The main button for a video that is on the screen. */
export const keepAndRemind = (
  { site = 'youtube' }: Failure,
  keep: () => Promise<void>,
  close: () => void,
): NextStep => ({
  label: 'Keep it and remind me later',
  run: () =>
    void keep()
      .then(() => remind(site))
      .then((isSet) => isSet && close())
      .catch(() =>
        useProblemStore.setState({ problem: 'The video could not be kept. Try again.' }),
      ),
})

/** What can be done about a bot check. Nothing is sure to help, so nothing is promised. */
export function botCheckHelp({ site = 'youtube', signIn, engineUpdate }: Failure) {
  const name = nameOfSite(site)
  return {
    now: `To try now, first ${words.otherConnection} It is not sure to help.`,
    others: [
      'If you use a VPN, turn it off.',
      signIn === 'none' && `You can use a sign-in. ${spareAccount(name)}`,
      // An update rarely changes the bot check.
      engineUpdate === 'available' &&
        'Settings also has a download engine update, which may not help here.',
      'None of this is sure to help.',
    ].filter((text) => text !== false),
  }
}

export const OTHER_THINGS = 'Other things to try'

export const useReminderProblem = () => useProblemStore((store) => store.problem)

/** Of the reason why the queue stopped. */
export const reminderFor = ({ reminders }: QueueState, { kind, site = 'youtube' }: Failure) =>
  kind === 'bot-check' ? reminders?.find((one) => one.site === site && !one.isDue) : undefined

export const reminderText = ({ at }: Reminder): string => `Grabmux reminds you ${clockText(at)}.`

/** Each reminder that nothing else on the page tells about. */
export function reminderNotices(queue: QueueState, start: () => void) {
  const { reminders = [], items, stop, isRunning } = queue
  if (isRunning) return []
  const isTold = ({ site, isDue }: Reminder) =>
    !isDue && stop?.failure.kind === 'bot-check' && (stop.failure.site ?? 'youtube') === site
  return reminders
    .filter((reminder) => !isTold(reminder))
    .map((reminder) => {
      const { site, isDue } = reminder
      const name = nameOfSite(site)
      const isWaiting = (item: QueueState['items'][number]) =>
        item.state === 'waiting' && siteOf(item.videoId) === site
      const count = items.filter(isWaiting).length
      const videos = `${countVideos(count, site)} from ${name}`
      return {
        site,
        title: isDue ? `Try ${videos} again?` : reminderText(reminder),
        note: isDue
          ? `${name} asked for proof before, and it may do so again. You can also ${words.otherConnection}`
          : `${videos} ${count === 1 ? 'waits' : 'wait'} in the queue. ${name} is not asked before you want it. ${words.untilReminder}`,
        steps: isDue
          ? [tryAgain(site, start), { label: 'Remind me later', run: () => void remind(site) }]
          : [tryAgain(site, start)],
        end: { label: isDue ? 'Not now' : 'No reminder', run: () => void remind(site, false) },
        isDue,
      }
    })
}
