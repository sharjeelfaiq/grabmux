import type { AppUpdateStatus } from '@shared/api'
import { create } from 'zustand'

interface AppUpdateState {
  /** Null until the backend has answered. */
  status: AppUpdateStatus | null
  isChecking: boolean
  /** True after "Not now". The version stays available in Settings. */
  isPutOff: boolean
  check: () => Promise<void>
  download: () => Promise<void>
  install: () => Promise<void>
  putOff: () => void
}

const EVERY_MS = 500

export const useAppUpdateStore = create<AppUpdateState>((set) => ({
  status: null,
  isChecking: false,
  isPutOff: false,
  check: async () => {
    set({ isChecking: true })
    try {
      set({ status: await window.grabmux.checkAppUpdate() })
    } finally {
      set({ isChecking: false })
    }
  },
  download: async () => {
    const show = async () => set({ status: await window.grabmux.getAppUpdate() })
    const timer = setInterval(() => void show(), EVERY_MS)
    const finished = window.grabmux.downloadAppUpdate()
    try {
      await show()
      await finished
    } finally {
      clearInterval(timer)
      await show()
    }
  },
  install: async () => set({ status: await window.grabmux.installAppUpdate() }),
  putOff: () => set({ isPutOff: true }),
}))
