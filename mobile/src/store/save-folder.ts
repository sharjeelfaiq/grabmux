import type { SettingsReply } from '@shared/api'
import { useAppStore } from '@shared/ui/app-store'

let choose: () => Promise<SettingsReply> = () => grabmux.getSettings()

/** Told once by the start of the app, because only Android has this way back. */
export const setUseDownloads = (use: typeof choose): void => void (choose = use)

export const goBackToDownloads = async (): Promise<void> =>
  useAppStore.setState({ settings: await choose() })
