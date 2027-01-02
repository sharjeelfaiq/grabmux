import { create } from 'zustand'

/** A start is usually over before that, and another word would only flicker. */
const READABLE_MS = 200

type Pressed = 'start' | 'add'

interface Starting {
  /** The button that was pressed, until Grabmux has answered. */
  pressed: Pressed | null
  /** It takes so long that the button says so. */
  isSlow: boolean
  /** Does it once, however often somebody presses meanwhile. */
  press: (button: Pressed, work: () => Promise<unknown>) => Promise<void>
}

export const useStarting = create<Starting>((set, get) => ({
  pressed: null,
  isSlow: false,
  press: async (pressed, work) => {
    if (get().pressed) return
    set({ pressed })
    const timer = setTimeout(() => set({ isSlow: true }), READABLE_MS)
    try {
      await work()
    } finally {
      clearTimeout(timer)
      set({ pressed: null, isSlow: false })
    }
  },
}))
