import { create } from 'zustand'
import type { Asked, HandedOverReply, HandOver, Offer } from '../../backend/hand-over'
import { endText } from './hand-over-words'

type Work = Pick<HandOver, 'asked' | 'offer' | 'start' | 'yes' | 'no' | 'stop'>

let work: Work | null = null
/** Told once by the start of the app, because only a phone hands files to other apps. */
export const setHandOver = (use: Work): void => void (work = use)

interface HandOverStore {
  isBusy: boolean
  /** What the user reads before the first files. */
  offer: Offer | null
  /** Also what earlier backups have. */
  withEarlier: boolean
  /** The question after each group. */
  asked: Asked | null
  message: string | null
  problem: string | null
  /** Asks again what was not answered, perhaps because Android has ended Grabmux. */
  look: () => void
  open: () => Promise<void>
  chooseEarlier: (withEarlier: boolean) => void
  start: () => Promise<void>
  answer: (answer: 'yes' | 'no' | 'stop') => Promise<void>
  /** The question stays, and comes back on the next visit. */
  close: () => void
}

const NOT_DONE = 'This did not work. Try again.'

export const useHandOver = create<HandOverStore>((set, get) => {
  const once = async (ask: (work: Work) => Promise<Partial<HandOverStore>>) => {
    if (get().isBusy || !work) return
    set({ isBusy: true, message: null, problem: null })
    const change = await ask(work).catch(() => ({ problem: NOT_DONE }))
    set({ isBusy: false, ...change })
  }
  const take = async (ask: Promise<HandedOverReply>): Promise<Partial<HandOverStore>> => {
    const reply = await ask
    const closed = { offer: null, asked: null }
    if (reply.status === 'asked') return { ...closed, asked: reply.asked }
    if (reply.status === 'failed') return { ...closed, problem: reply.message }
    return { ...closed, message: endText(reply) }
  }
  return {
    isBusy: false,
    offer: null,
    withEarlier: false,
    asked: null,
    message: null,
    problem: null,
    look: () => {
      if (!get().isBusy && work) set({ asked: work.asked() })
    },
    open: () =>
      once(async (work) => {
        const asked = work.asked()
        return asked ? { asked } : { offer: await work.offer(), withEarlier: false }
      }),
    chooseEarlier: (withEarlier) => set({ withEarlier }),
    start: () => once((work) => take(work.start(get().withEarlier))),
    answer: (answer) => once((work) => take(work[answer]())),
    close: () => set({ offer: null, asked: null }),
  }
})
