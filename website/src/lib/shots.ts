/**
 * The pictures of the docs and of the start page since the new look. They lie in website/pictures and
 * show made-up lists and films by NASA. docs/website.md says how to make them again.
 */
export const SHOTS = {
  pc: {
    size: { width: 1440, height: 976 },
    screens: ['first', 'video', 'downloading', 'part', 'saved', 'ai-apps'],
  },
  phone: {
    size: { width: 640, height: 1386 },
    screens: ['first', 'downloading', 'saved', 'listen', 'statuses', 'text'],
  },
} as const

export type ShotApp = keyof typeof SHOTS
export type ShotScreen<App extends ShotApp> = (typeof SHOTS)[App]['screens'][number]

export const shotFile = (app: ShotApp, screen: string, theme: 'light' | 'dark') =>
  `/pictures/docs/${app}-${screen}-${theme}`
