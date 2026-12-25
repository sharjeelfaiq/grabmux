import { useColorScheme } from 'react-native'

/** The colours of docs/design/README.md. A test compares them with those of the desktop app. */
export const COLOURS = {
  background: ['#ffffff', '#181c1a'],
  foreground: ['#171b18', '#f1f3ee'],
  sidebar: ['#eef0ea', '#101312'],
  card: ['#ffffff', '#202522'],
  primary: ['#ffc629', '#ffc629'],
  'primary-hover': ['#ffd65c', '#ffd65c'],
  'primary-foreground': ['#171b18', '#171b18'],
  muted: ['#f5f6f2', '#202522'],
  'muted-foreground': ['#535b55', '#aeb6af'],
  border: ['#d8dcd3', '#363d39'],
  input: ['#7a827b', '#7f8982'],
  ring: ['#0a5bd3', '#8bbcff'],
  signal: ['#ffc629', '#ffc629'],
  'signal-pale': ['#fff1bf', '#40371a'],
  mark: ['#171b18', '#ffc629'],
  destructive: ['#a3261b', '#ff9d90'],
  success: ['#1e6b43', '#84d6a8'],
} as const satisfies Record<string, readonly [light: string, dark: string]>

export type ColourName = keyof typeof COLOURS
export type Colours = Record<ColourName, string>

const pick = (index: 0 | 1) =>
  Object.fromEntries(Object.entries(COLOURS).map(([name, both]) => [name, both[index]])) as Colours
const LIGHT = pick(0)
const DARK = pick(1)

/** Follows the phone, or the choice in Settings, which the backend applies. */
export const useColours = (): Colours => (useColorScheme() === 'dark' ? DARK : LIGHT)
