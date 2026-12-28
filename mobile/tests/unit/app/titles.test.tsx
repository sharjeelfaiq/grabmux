import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo, StyleSheet, type ViewStyle } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import { START, titleAt } from '@/pages/title-way'
import { COLOURS } from '@/ui/colours'

// The whole app with the real backend. A finger scrolls in scripts/emulator/long-list-tests.mjs.
const options = { version: '1.0.0', isRelease: false, databaseName: 'titles.db' }
globalThis.grabmux = startBackend(options).client
const { App } = jest.requireActual<typeof import('@/app')>('@/app')
const { useAppStore } = jest.requireActual<typeof import('@shared/ui/app/app-store')>(
  '@shared/ui/app/app-store',
)
const { showPart } = jest.requireActual<typeof import('@/features/app/place-store')>(
  '@/features/app/place-store',
)
const { useMotionStore } = jest.requireActual<typeof import('@/ui/motion')>('@/ui/motion')

const scroll = (view: Parameters<typeof fireEvent>[0], y: number) =>
  act(async () => {
    const nativeEvent = {
      contentOffset: { x: 0, y },
      contentSize: { width: 400, height: 5000 },
      layoutMeasurement: { width: 400, height: 700 },
    }
    await fireEvent(view, 'scroll', { nativeEvent })
  })
const page = () => screen.getByTestId('page downloading')
const lowTitle = () => screen.queryByTestId('low-title')
const grounds = () =>
  screen
    .getAllByTestId('title-ground', { includeHiddenElements: true })
    .map(({ props }) => StyleSheet.flatten<ViewStyle>(props['style'] as ViewStyle))
const seen = () => grounds().map((style) => style?.opacity)

beforeEach(async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true)
  await useAppStore.getState().confirmNotice()
  await act(() => showPart('downloading'))
})
afterEach(() => jest.restoreAllMocks())

it('brings the low title back after a little way up, and lets it go after a little way down', () => {
  const after = (...places: number[]) => places.reduce(titleAt, START).title
  expect(after(300)).toBe('away')
  // A finger that rests is never quite still.
  expect(after(300, 280)).toBe('away')
  expect(after(300, 275)).toBe('low')
  expect(after(300, 290, 280, 275)).toBe('low')
  expect(after(300, 200, 206)).toBe('low')
  expect(after(300, 200, 150, 159)).toBe('away')
  // The large one is still partly there.
  expect(after(80, 50)).toBe('away')
  expect(after(300, 200, 30)).toBe('low')
  expect(after(300, 200, 0)).toBe('ends')
  expect(after(300, 200, 0, 30)).toBe('away')
})

it('leads to Search and Settings from far down on a part', async () => {
  await render(<App />)
  await screen.findByRole('header', { name: 'Downloading' })
  await scroll(page(), 600)
  expect(lowTitle()).toBeNull()
  await scroll(page(), 500)
  expect(lowTitle()).toBeTruthy()
  expect(screen.getAllByRole('header', { name: 'Downloading' })).toHaveLength(2)
  expect(screen.getAllByRole('button', { name: 'Search' })).toHaveLength(2)
  // Android's own line has the same ground.
  expect(grounds()).toEqual([
    expect.objectContaining({ opacity: 1, backgroundColor: COLOURS.ground[0] }),
  ])
  await scroll(page(), 520)
  expect(lowTitle()).toBeNull()
  expect(grounds()[0]).toMatchObject({ opacity: 0 })

  await scroll(page(), 400)
  await scroll(page(), 0)
  expect(lowTitle()).toBeNull()
})

it('goes softly when there is motion', async () => {
  await render(<App />)
  await screen.findByRole('header', { name: 'Downloading' })
  useMotionStore.setState({ hasMotion: true })
  await scroll(page(), 600)
  await scroll(page(), 500)
  await scroll(page(), 600)
  // It is still on its way.
  expect(lowTitle()).toBeTruthy()
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 400)))
  expect(lowTitle()).toBeNull()
})

it('keeps the low title for a screen reader', async () => {
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true)
  await render(<App />)
  await screen.findByRole('header', { name: 'Downloading' })
  expect(lowTitle()).toBeNull()
  await scroll(page(), 600)
  expect(lowTitle()).toBeTruthy()
  await scroll(page(), 10)
  expect(lowTitle()).toBeNull()
})

it('gives a title that stays a ground of its own once something lies below it', async () => {
  await act(() => useAppStore.getState().openPage('settings'))
  await render(<App />)
  await screen.findByRole('header', { name: 'Settings' })
  // Of Android's line, and of the title.
  expect(seen()).toEqual([0, 0])
  let list = screen.getByRole('button', { name: /^Save to/ })
  while (list.type !== 'RCTScrollView') list = list.parent!
  await scroll(list, 40)
  const lifted = { opacity: 1, backgroundColor: COLOURS['row-hover'][0] }
  expect(grounds()).toEqual([expect.objectContaining(lifted), expect.objectContaining(lifted)])
  await scroll(list, 0)
  expect(seen()).toEqual([0, 0])
})
