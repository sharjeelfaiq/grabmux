/** The groups, in their order. The docs of the website have the same ones. */
export const FUNCTION_GROUPS = {
  start: 'Start',
  save: 'Save videos',
  downloading: 'Downloading',
  saved: 'Your saved videos',
  terminal: 'Terminal',
  ai: 'AI apps',
  problems: 'Problems',
} as const

export type AppName = 'windows' | 'phone'

type Steps = readonly [string, ...string[]]
interface Place {
  /** What to press, one after the other, as the app calls it. */
  steps: Steps
  /** The first version of this app that has it. */
  since: string
}

export interface AppFunction {
  name: string
  /** One sentence for people who have never heard of it. */
  text: string
  group: keyof typeof FUNCTION_GROUPS
  /** The lines of docs/in-step.md that it stands for. */
  covers: readonly [string, ...string[]]
  /** Where it is. An app without it has no place here, and docs/in-step.md says why. */
  windows?: Place
  phone?: Place
}

/** The first versions, those with more sites and lists, and those with the new look. */
export const FIRST = { windows: '1.0.0', phone: '1.0.0' }
export const LISTS = { windows: '1.6.0', phone: '1.1.0' }
export const LOOK = { windows: '1.7.0', phone: '1.2.0' }
/** Those that came after it. */
export const AFTER_LOOK = { windows: '1.8.0', phone: '1.3.0' }
/** The phone had it from its first version on. */
export const windowsFrom = (windows: string): typeof FIRST => ({ windows, phone: '1.0.0' })

export const both = (since: typeof FIRST, windows: Steps, phone: Steps = windows) => ({
  windows: { steps: windows, since: since.windows },
  phone: { steps: phone, since: since.phone },
})
export const onlyWindows = (since: typeof FIRST, ...steps: Steps) => ({
  windows: { steps, since: since.windows },
})
export const onlyPhone = (since: typeof FIRST, ...steps: Steps) => ({
  phone: { steps, since: since.phone },
})
