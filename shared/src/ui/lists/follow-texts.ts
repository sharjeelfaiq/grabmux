import { MOST_A_DAY, MOST_AT_ONCE, MOST_GB_A_DAY, type Follow } from '@shared/facts/lists/follow'
import type { ListLink } from '@shared/facts/lists/list-link'
import { clockText } from '@shared/ui/common/date-text'
import { useKeptStore } from './kept-store'

/** The one name for it, wherever Grabmux looks when the user wants that. */
export const LOOK_FOR_NEW = 'Look for new videos'
/** The place on Downloading. */
export const FOLLOWING = 'Following'
export const FOLLOWING_EMPTY =
  'Follow a channel, playlist or profile, and Grabmux finds its new videos. Paste its link to begin.'
export const followName = (of: ListLink['kind']): string => `Follow this ${of}`

/** The heading above the choices and their name for screen readers. */
const SAVE_NEW = 'Save new videos by itself'
const TIMES = [
  { value: 'ask', label: 'Only when I ask' },
  { value: 'day', label: 'Once a day' },
  { value: 'week', label: 'Once a week' },
] as const
type Every = (typeof TIMES)[number]['value']
const NOTES = {
  ask: `Nothing is saved by itself. In Downloading, under ${FOLLOWING}, you can look for new videos at any time.`,
  byItself: `Only videos that come after this choice. With more than ${MOST_AT_ONCE} at once, Grabmux asks you first. Your sign-ins are not used for this. Nothing is deleted when a video disappears from the list.`,
}

/** Whether and when the new videos of a list are saved by themselves. */
export function useFollowTimes() {
  const { follow, chooseFollow } = useKeptStore()
  const chosen: Every = follow?.every ?? 'ask'
  return {
    name: SAVE_NEW,
    choices: TIMES,
    chosen,
    choose: (every: Every) => chooseFollow(every === 'ask' ? null : { every }),
    note: follow ? NOTES.byItself : NOTES.ask,
    /** Null while Grabmux looks only when the user asks. */
    time: follow && {
      name: 'Look at this time',
      at: follow.at,
      choose: (at: string) => chooseFollow({ at }),
    },
  }
}

/** What Grabmux does with a list by itself. */
export function followText({ isPaused, waits, hasBegun, nextAt }: Follow, site: string): string {
  if (isPaused) return 'Saving by itself is paused.'
  const next = clockText(nextAt)
  switch (waits) {
    case 'bot-check':
      return `${site} asked for proof that you are not a bot, so Grabmux does not look there by itself any more. Press ${LOOK_FOR_NEW} when you want to go on.`
    case 'day-limit':
      return `Grabmux saves up to ${MOST_A_DAY} videos or ${MOST_GB_A_DAY} GB a day by itself, and the limit for today is reached. It goes on ${next}. What waits in the queue starts when you want it.`
    case 'too-many':
      return `More than ${MOST_AT_ONCE} new videos came at once. Choose which ones to save, and Grabmux goes on by itself.`
    case 'connection':
      return `Grabmux had no connection that it may use. It looks again ${next}.`
    case 'not-read':
      return `The list could not be read the last time. Grabmux looks again ${next}.`
    default:
      if (!hasBegun) return 'Grabmux first looks at what the list has now. That is not saved.'
      return `New videos are saved by themselves. Grabmux looks again ${next}.`
  }
}
