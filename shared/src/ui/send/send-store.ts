import '@shared/ui/common/grabmux'
import type { DeviceKind, SendDevices, SendState } from '@shared/api'
import { create } from 'zustand'
import { useHistoryStore } from '@shared/ui/saved/history-store'

interface SendStore {
  isOpen: boolean
  /** What it sends to, or null if the user has not chosen that. */
  to: DeviceKind | null
  /** The videos with which it was opened. */
  asked: readonly number[]
  /** Numbers of saved videos. None of them means that this device only receives. */
  chosen: ReadonlySet<number>
  /** What happens now, or null before the user has begun. */
  state: SendState | null
  /** Opens it with these videos chosen. */
  show: (ids: readonly number[], to: DeviceKind | null) => void
  choose: (id: number) => void
  /** With the address that the camera has read, on a phone. */
  start: (address?: string) => Promise<void>
  answer: (yes: boolean) => void
  /** Back to the choice of videos. */
  again: () => void
  close: () => void
  devices: SendDevices
  problem: string | null
  loadDevices: () => Promise<void>
  forget: (id: string) => Promise<void>
}

/** As many as the backend takes. */
export const MOST_SENT = 100
const NOT_STARTED = 'Sending did not start. Close Grabmux, open it and try again.'
const NOT_REMOVED = 'The device could not be removed. Try again.'

/** Sends saved videos to another device, and gets some from there. */
export const useSendStore = create<SendStore>((set, get) => {
  grabmux.onSending((state) => {
    const before = get().state?.received ?? 0
    set({ state: state.step === 'closed' ? null : state })
    if (state.received > before) void useHistoryStore.getState().load()
  })
  const end = () => void grabmux.closeSending().catch(() => undefined)
  const update = async (ask: () => Promise<SendDevices>, problem: string | null) => {
    try {
      set({ devices: await ask(), problem: null })
    } catch {
      set({ problem })
    }
  }
  return {
    isOpen: false,
    to: null,
    asked: [],
    chosen: new Set(),
    state: null,
    show: (asked, to) =>
      set({ isOpen: true, state: null, to, asked, chosen: new Set(asked.slice(0, MOST_SENT)) }),
    choose: (id) => {
      const chosen = new Set(get().chosen)
      if (!chosen.delete(id) && chosen.size < MOST_SENT) chosen.add(id)
      set({ chosen })
    },
    start: async (address) => {
      set({ isOpen: true })
      const { chosen, to } = get()
      // A phone shows the code to another one, and reads the one of a PC.
      const way = address === undefined ? { shows: to === 'phone' } : { address }
      await grabmux
        .openSending({ ids: [...chosen], ...way })
        .catch(() => set({ state: { ...NOTHING, step: 'failed', problem: NOT_STARTED } }))
    },
    answer: (yes) => {
      const { question } = get().state ?? NOTHING
      void grabmux.answerSending({ yes, question }).catch(() => undefined)
    },
    again: () => {
      // The one that was connected just now, also if a code has led to it.
      set({ state: null, to: get().state?.other ?? get().to })
      end()
    },
    close: () => {
      set({ isOpen: false, state: null, to: null, chosen: new Set() })
      end()
    },
    devices: [],
    problem: null,
    // A list below other settings, so a failure is not worth a message.
    loadDevices: () => update(() => grabmux.getDevices(), null),
    forget: (id) => update(() => grabmux.forgetDevice({ id }), NOT_REMOVED),
  }
})

const NOTHING: Omit<SendState, 'step' | 'problem'> = {
  ...{ address: null, digits: null, device: null, other: null },
  ...{ going: [], coming: [], room: null, moving: null, sent: 0, received: 0 },
  ...{ note: null, question: 0 },
}
