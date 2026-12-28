import { createContext, use } from 'react'
import { useColorScheme } from 'react-native'

/** The colours of docs/design/README.md. A test compares them with those of the desktop app. */
export const COLOURS = {
  background: ['#ffffff', '#0e100f'],
  foreground: ['#121512', '#f4f6f2'],
  card: ['#ffffff', '#181b19'],
  muted: ['#eff1ed', '#262a27'],
  'muted-foreground': ['#565e58', '#a9b1ab'],
  ground: ['#eff1ed', '#181b19'],
  row: ['#ffffff', '#262a27'],
  'row-hover': ['#e6e9e4', '#343935'],
  chosen: ['#ffe7a3', '#4d3d0a'],
  border: ['#dfe3dc', '#2f3431'],
  track: ['#6b736c', '#565e58'],
  input: ['#7a827b', '#737c76'],
  primary: ['#ffc629', '#ffc629'],
  'primary-foreground': ['#121512', '#121512'],
  ring: ['#0a5bd3', '#8bbcff'],
  mark: ['#121512', '#ffc629'],
  'mark-foreground': ['#ffc629', '#121512'],
  destructive: ['#a3261b', '#ff9d90'],
  success: ['#1e6b43', '#84d6a8'],
} as const satisfies Record<string, readonly [light: string, dark: string]>

export type ColourName = keyof typeof COLOURS
type Colours = Record<ColourName, string>

const pick = (index: 0 | 1) =>
  Object.fromEntries(Object.entries(COLOURS).map(([name, both]) => [name, both[index]])) as Colours
const LIGHT = pick(0)
const DARK = pick(1)

/** So much of a colour, for what cannot be pressed now: the numbers of Google's buttons. */
export const FADED = { ground: '1a', words: '61' } as const

/** Follows the phone, or the choice in Settings, which the backend applies. */
export const useColours = (): Colours => (useColorScheme() === 'dark' ? DARK : LIGHT)

/** On what something stands: the plain page, the toned ground of a page with groups or of a panel, or a row or notice. */
export const Beneath = createContext<'plain' | 'toned' | 'row'>('plain')

/** The ground of the page. */
export function useGround(): string {
  const { background, ground } = useColours()
  return use(Beneath) === 'toned' ? ground : background
}

/** The ground of a title while something lies below it. */
export function useTitleGround(): string {
  const colours = useColours()
  return use(Beneath) === 'toned' ? colours['row-hover'] : colours.ground
}

/** The ground of a row, a second button or a list to choose from, so that it is seen where it stands. */
export function useRaised(): string {
  const { muted, row, foreground } = useColours()
  return { plain: muted, toned: row, row: foreground + SECOND }[use(Beneath)]
}
/** 8% of the text colour. */
const SECOND = '14'

/** Between rows, words on pictures, what can be pressed, pictures and groups, and what lies above the page. */
export const RADIUS = { inner: 4, small: 8, medium: 12, large: 16, sheet: 28 } as const

/** Play is round and pause has corners, so that the shape says which one it is. */
export const PLAY_SIGN = { size: 72, play: 36, pause: 20 } as const

/** The ground of words on a picture, and what darkens the page below a sheet. */
export const TAG = 'rgba(10, 12, 11, 0.86)'
/** The same for a whole line above a video. White words can still be read on a white picture. */
export const SHADE = 'rgba(10, 12, 11, 0.6)'
/** What is drawn on a video, in both designs. */
export const ON_PICTURE = '#ffffff'
/** A grey over a pressed picture: a bright one gets darker, and a dark one brighter. */
export const PRESSED_PICTURE = 'rgba(128, 128, 128, 0.4)'
export const BACKDROP = 'rgba(0, 0, 0, 0.4)'
