import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { applyTheme, followWallpaper } from '@/backend/apply-theme'
import { coloursFrom, COLOURS, useColours, useWallpaper, type ColourName } from '@/ui/colours'
import { Text } from '@/ui/text'
import { contrast } from '../../../../shared/tests/contrast'
import { phone } from '../../native/engine'
import { wallpapers } from '../../native/wallpapers'

const setSettings = jest.fn(async (change: object) => change)
globalThis.grabmux = { setSettings } as never
const { ThemeSetting } = jest.requireActual<typeof import('@/features/settings/theme-setting')>(
  '@/features/settings/theme-setting',
)

const NAME = 'Colors of the wallpaper'
const off = { theme: 'system', wallpaperColours: false } as const
const on = { ...off, wallpaperColours: true }
afterEach(async () => {
  phone.wallpaper = null
  await act(() => applyTheme(off))
})

// The same pairs as for the usual colours, in desktop/tests/unit/window/colours.test.ts.
const PAGES = ['background', 'card', 'muted', 'ground', 'row'] as const
const GROUNDS = [...PAGES, 'row-hover', 'chosen'] as const
const WORDS: [ColourName, readonly ColourName[]][] = [
  ['foreground', GROUNDS],
  ['muted-foreground', GROUNDS],
  ['background', ['foreground']],
  ['destructive', PAGES],
  ['success', PAGES],
  ['primary-foreground', ['primary']],
]
const LINES: [ColourName, readonly ColourName[]][] = [
  ['input', PAGES],
  ['ring', [...PAGES, 'chosen']],
  ['track', ['primary']],
  ['mark', [...PAGES, 'chosen', 'mark-foreground']],
]

it('can be read with every wallpaper, light and dark', () => {
  expect(Object.keys(wallpapers).length).toBeGreaterThanOrEqual(12)
  const faint: string[] = []
  for (const [name, tones] of Object.entries(wallpapers)) {
    for (const [theme, colours] of Object.entries(coloursFrom(tones))) {
      const look = (pairs: typeof WORDS, least: number) => {
        for (const [one, others] of pairs) {
          for (const other of others) {
            const ratio = contrast(colours[one], colours[other])
            if (!(ratio >= least)) faint.push(`${name}, ${theme}: ${one} on ${other}, ${ratio}`)
          }
        }
      }
      look(WORDS, 4.5)
      look(LINES, 3)
    }
  }
  expect(faint).toEqual([])
})

it('changes everything but the colours of problems, of what worked, and of keyboard use', () => {
  const { light, dark } = coloursFrom(wallpapers['blue']!)
  const names = Object.keys(COLOURS) as ColourName[]
  const same = names.filter((name) => COLOURS[name][0] === light[name])
  expect(same).toEqual(['ring', 'destructive', 'success'])
  expect(names.filter((name) => COLOURS[name][1] === dark[name])).toEqual(same)
  // Dark pages are a little darker than their groups, as with the usual colours.
  expect(new Set([dark.background, dark.ground, dark.row, dark['row-hover']]).size).toBe(4)
})

function Shown() {
  return <Text>{useColours().primary}</Text>
}

it('follows a new wallpaper at once, and only while the user wants it', async () => {
  phone.wallpaper = wallpapers['blue']!
  await render(<Shown />)
  await act(() => applyTheme(off))
  expect(screen.getByText('#ffc629')).toBeTruthy()
  await act(() => applyTheme(on))
  expect(screen.getByText(phone.wallpaper.accent1_200)).toBeTruthy()
  const before = useWallpaper.getState().colours
  await act(() => applyTheme(on))
  expect(useWallpaper.getState().colours).toBe(before)
  phone.wallpaper = wallpapers['green']!
  await act(() => applyTheme(on))
  expect(screen.getByText(phone.wallpaper.accent1_200)).toBeTruthy()
  // An older Android, for example after a backup of another phone.
  phone.wallpaper = null
  await act(() => applyTheme(on))
  expect(screen.getByText('#ffc629')).toBeTruthy()
})

it('hears of a new wallpaper while it stays in front', async () => {
  phone.wallpaper = wallpapers['blue']!
  await render(<Shown />)
  await act(() => followWallpaper(() => on))
  expect(screen.getByText(phone.wallpaper.accent1_200)).toBeTruthy()
  phone.wallpaper = wallpapers['green']!
  await act(() => phone.send('onWallpaper'))
  expect(screen.getByText(phone.wallpaper.accent1_200)).toBeTruthy()
})

it('is a choice below the theme, where Android makes such colours', async () => {
  await render(<ThemeSetting settings={on as never} />)
  await fireEvent.press(screen.getByRole('button', { name: 'Theme: Same as the phone' }))
  expect(screen.queryByText(NAME)).toBeNull()
  await screen.unmount()

  phone.wallpaper = wallpapers['blue']!
  await render(<ThemeSetting settings={off as never} />)
  await fireEvent.press(screen.getByRole('button', { name: 'Theme: Same as the phone' }))
  await fireEvent.press(screen.getByRole('switch', { name: NAME, checked: false }))
  expect(setSettings).toHaveBeenCalledWith({ wallpaperColours: true })
  await screen.rerender(<ThemeSetting settings={on as never} />)
  const line = {
    name: `Theme: Same as the phone, ${NAME.toLowerCase()}`,
    includeHiddenElements: true,
  }
  expect(screen.getByRole('button', line)).toBeTruthy()
})
