import '@shared/ui/common/grabmux'
import type { AppUpdateStatus } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { create } from 'zustand'
import { dateInSentence } from '@shared/ui/common/date-text'
import { words } from '@shared/ui/common/words'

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
      set({ status: await grabmux.checkAppUpdate() })
    } finally {
      set({ isChecking: false })
    }
  },
  download: async () => {
    const show = async () => set({ status: await grabmux.getAppUpdate() })
    const timer = setInterval(() => void show(), EVERY_MS)
    const finished = grabmux.downloadAppUpdate()
    try {
      await show()
      await finished
    } finally {
      clearInterval(timer)
      await show()
    }
  },
  install: async () => set({ status: await grabmux.installAppUpdate() }),
  putOff: () => set({ isPutOff: true }),
}))

/** What happens with the version that was found. */
export function updateText({ update, isReady, progress }: AppUpdateStatus): string {
  if (isReady) return `${APP_NAME} ${update} is ready${words.updateReady}`
  if (progress !== null) return `Downloading ${APP_NAME} ${update}: ${progress}%`
  return `${APP_NAME} ${update} is available.`
}

export function lastCheckText({ update, checkedAt }: AppUpdateStatus): string {
  if (!checkedAt) return 'Not checked for a new version yet.'
  return `${update ? '' : 'Up to date. '}Last checked ${dateInSentence(checkedAt)}.`
}
