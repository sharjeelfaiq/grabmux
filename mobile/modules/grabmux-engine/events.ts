/** What opened the app: a link from another app, or a tap on a notification. */
export interface Opened {
  text?: string
  page?: string
  /** The address of a file that another app shared. */
  file?: string
}

/** What the native part tells by itself. */
export type Events = {
  onOutput: (event: { id: number; source: 'stdout' | 'stderr'; lines: string[] }) => void
  /** The code is 137 or -9 for a program that was stopped. */
  onExit: (event: { id: number; code: number }) => void
  /** The user pressed the button on the notification. */
  onCancelWork: () => void
  onPauseWork: () => void
  /** Android allows this work no longer today. */
  onWorkTimeOver: () => void
  onOpened: (event: Opened) => void
  /** A line was pressed that belongs to the icon of the app. takeShortcut says which one. */
  onShortcut: () => void
  onDownloadBytes: (event: { target: string; bytes: number }) => void
  /** What downloads would use now. Only after watchConnection. */
  onConnection: (event: { connection: 'free' | 'costs-data' | 'none' }) => void
  onInstallProblem: (event: { problem: string }) => void
  /** It is time for the queue. Without an exact alarm, Android lets no work start behind other apps. */
  onAlarm: (event: { mayStart: boolean }) => void
  /** It is time for a reminder, and Grabmux decides what to show. */
  onReminder: () => void
  /** Only after watchHeadphones. */
  onHeadphonesOut: () => void
  /** Android has other colours now, see wallpaperTones. */
  onWallpaper: () => void
}
