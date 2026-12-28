import '@shared/ui/common/grabmux'
import { MAX_PLANNED, type Planned, type PlannedFacts } from '@shared/facts/live/planned'
import { create } from 'zustand'
import { clockText } from '@shared/ui/common/date-text'
import { words } from '@shared/ui/common/words'

interface PlannedStore {
  /** Why Grabmux cannot wait for a video. */
  problem: string | null
  /** Answers whether it waits now. */
  wait: (facts: PlannedFacts) => Promise<boolean>
  remove: (videoId: string) => void
}

export const usePlannedStore = create<PlannedStore>((set) => ({
  problem: null,
  wait: async (facts) => {
    const problem = await grabmux
      .waitForPlanned(facts)
      .catch(() => `Grabmux could not plan this. It waits for ${MAX_PLANNED} videos at most.`)
    set({ problem })
    return problem === null
  },
  // The list of the queue tells what is left.
  remove: (videoId) => void grabmux.removePlanned({ videoId }).catch(() => undefined),
}))

/** What is offered in place of reading the video again. */
export const waitLabel = ({ isPremiere }: PlannedFacts): string =>
  isPremiere ? 'Save when it is published' : 'Wait and record'

export function startText({ startsAt, isPremiere }: PlannedFacts, now = Date.now()): string {
  const when = clockText(startsAt, new Date(now))
  if (startsAt <= now) return `It was planned for ${when}.`
  return `${isPremiere ? 'Its premiere is' : 'It starts'} ${when}.`
}

/** One line about how it stands, and one about what comes next. */
export function plannedTexts(item: Planned): { state: string; next: string } {
  const { phase, end, message = '', isPremiere, startsAt } = item
  const state = startText(item)
  if (phase === 'waiting') {
    return {
      state,
      next: isPremiere
        ? 'Grabmux saves it when it is published, in your usual quality.'
        : 'Grabmux records it from its start, in your usual quality.',
    }
  }
  if (phase === 'late') {
    const often = isPremiere ? 'every 10 minutes' : 'every few minutes'
    return {
      state,
      next: `${message && `${message.replace(/\.?$/, '.')} `}Grabmux looks for it ${often}.`,
    }
  }
  const rest = 'Open it to see whether the finished video is there.'
  switch (end) {
    case 'missed':
      return {
        state: `It was planned for ${clockText(startsAt)}, and Grabmux missed it.`,
        next: `${words.whyMissed} Open it to record the rest, or to save the finished video.`,
      }
    case 'ended':
      return { state: 'It has ended already, so nothing was recorded.', next: rest }
    case 'not-started':
      return { state: `${state} It did not start for hours.`, next: rest }
    default:
      return { state: 'Grabmux does not wait for it any more.', next: message }
  }
}
