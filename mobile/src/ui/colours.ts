import { createContext, use } from 'react'
import { useColorScheme } from 'react-native'

/** The colours of docs/design/README.md. A test compares them with those of the desktop app. */
export const COLOURS = {
  background: ['#ffffff', '#0e100f'],
  foreground: ['#121512', '#f4f6f2'],
  card: ['#ffffff', '#181b19'],
  muted: ['#eff1ed', '#262a27'],
  'muted-hover': ['#e2e5df', '#343935'],
  'muted-foreground': ['#565e58', '#a9b1ab'],
  /** Below grouped rows, and what lies above the page. */
  ground: ['#eff1ed', '#121513'],
  /** One of these rows. */
  row: ['#ffffff', '#222623'],
  'row-pressed': ['#f4f6f2', '#2e332f'],
  /** What is chosen or open. */
  chosen: ['#ffe7a3', '#4d3d0a'],
  border: ['#dfe3dc', '#2f3431'],
  input: ['#7a827b', '#737c76'],
  primary: ['#ffc629', '#ffc629'],
  'primary-hover': ['#ffd65c', '#ffd65c'],
  'primary-foreground': ['#121512', '#121512'],
  ring: ['#0a5bd3', '#8bbcff'],
  mark: ['#121512', '#ffc629'],
  'mark-foreground': ['#ffc629', '#121512'],
  destructive: ['#a3261b', '#ff9d90'],
  success: ['#1e6b43', '#84d6a8'],
} as const satisfies Record<string, readonly [light: string, dark: string]>

/** On which ground the rows lie: true inside a panel or a page of Settings, false on the plain page. */
export const OnGround = createContext(false)
export const useRowColour = () => {
  const colours = useColours()
  return use(OnGround)
    ? { rest: colours.row, pressed: colours['row-pressed'] }
    : { rest: colours.muted, pressed: colours['muted-hover'] }
}

export type ColourName = keyof typeof COLOURS
type Colours = Record<ColourName, string>

const pick = (index: 0 | 1) =>
  Object.fromEntries(Object.entries(COLOURS).map(([name, both]) => [name, both[index]])) as Colours
const LIGHT = pick(0)
const DARK = pick(1)

/** Follows the phone, or the choice in Settings, which the backend applies. */
export const useColours = (): Colours => (useColorScheme() === 'dark' ? DARK : LIGHT)

/** Words on pictures, what can be pressed, pictures and groups, and what lies above the page. */
export const RADIUS = { inner: 4, small: 8, medium: 12, large: 16, sheet: 28, full: 100 } as const

/** The ground of words on a picture, and what darkens the page below a sheet. */
export const TAG = 'rgba(10, 12, 11, 0.86)'
/** What is drawn on a video, in both designs. */
export const ON_PICTURE = '#ffffff'
export const BACKDROP = 'rgba(0, 0, 0, 0.58)'
