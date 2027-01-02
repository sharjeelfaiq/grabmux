import '@shared/ui/common/grabmux'
import { ALL_STEPS, stepText, type Sent, type Step } from '@shared/facts/usage/steps'
import type { UsageState } from '@shared/messages/usage/requests'
import { create } from 'zustand'

interface UsageStore {
  /** Null while this Grabmux can send nothing. Then nothing about it is shown. */
  usage: UsageState | null
  load: () => Promise<void>
  /** The question is on the page now. */
  asked: () => void
  answer: (isYes: boolean) => Promise<void>
}

export const useUsageStore = create<UsageStore>((set) => ({
  usage: null,
  // Nobody misses it, so a failure is not worth a message.
  load: async () => set({ usage: await grabmux.getUsage().catch(() => null) }),
  asked: () => void grabmux.usageAsked().catch(() => undefined),
  answer: async (isYes) => set({ usage: await grabmux.answerUsage({ isYes }).catch(() => null) }),
}))

/** Hands over one step. The backend refuses it without a yes. */
export const noteUse = (step: Step): void => void grabmux.noteUsage(step).catch(() => undefined)

const WEEKS = { first: 'in the first week', later: 'after the first week' }

/** What goes with each step, like "Windows, version 1.7.0, after the first week, random number 5f0c...". */
const aroundText = ({ system, version, week, number }: Sent): string =>
  `${system}, version ${version}, ${WEEKS[week]}, random number ${number}`

/** What "See exactly what is sent" says. */
export function usageTexts({ sent }: UsageState) {
  const last = sent.at(-1)
  return {
    listTitle: 'These steps can be sent, and nothing else',
    list: ALL_STEPS,
    around:
      'With each step go Windows or Android, the version of Grabmux, whether it is your first week, and a random number. The number is new at each start and after a day.',
    sentTitle: 'Last steps from this device',
    sent: sent.map(({ step }) => stepText(step)),
    sentAround: last
      ? `With each of them: ${aroundText(last)}`
      : 'Nothing was sent since you opened Grabmux.',
  }
}
