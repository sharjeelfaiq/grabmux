import type { HistoryList } from '@shared/api'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo, Dimensions, ScrollView } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import type { Box } from '@/features/saved/picture-places'
import { itemAt, rowAt, rowsOf } from '@/features/saved/rows'
import { targetOf } from '../screens'

// Two thousand saved videos on a phone. Nothing has a size here, so the test says how high each picture is, and what
// stands above the drawn ones is read from the page. The real thing is in scripts/emulator/long-list-tests.mjs.
const LARGE = 300
const HIGH = 180
const GAP = 22
/** What is above the list on its page. */
const HEAD = 200
const mockSeen = { y: 0, height: 800, heights: new Map<string, number>() }
jest.mock('@/features/saved/picture-places', () => ({
  ...jest.requireActual<object>('@/features/saved/picture-places'),
  boxOf: (view: { props?: { testID?: string; onTouchMove?: unknown } } | null): Box | null => {
    if (!view) return null
    const box = { x: 0, y: 0, width: 400, height: mockSeen.height }
    if (view.props?.onTouchMove) return { ...box, y: 200 - mockSeen.y }
    const key = view.props?.testID?.replace('spot ', '')
    return { ...box, height: (key && mockSeen.heights.get(key)) || mockSeen.height }
  },
}))

const options = { version: '1.0.0', isRelease: false, databaseName: 'long.db' }
globalThis.grabmux = startBackend(options).client
const { App } = jest.requireActual<typeof import('@/app')>('@/app')
const { showPart } = jest.requireActual<typeof import('@/features/app/place-store')>(
  '@/features/app/place-store',
)
const { useAppStore } = jest.requireActual<typeof import('@shared/ui/app/app-store')>(
  '@shared/ui/app/app-store',
)
const { useHistoryStore } = jest.requireActual<typeof import('@shared/ui/saved/history-store')>(
  '@shared/ui/saved/history-store',
)
const { tileHeight } = jest.requireActual<typeof import('@/features/saved/saved-tile')>(
  '@/features/saved/saved-tile',
)
const { useMotionStore } = jest.requireActual<typeof import('@/ui/motion')>('@/ui/motion')

const MANY = 2000
/** One each day, back from the end of 2026. */
const saved = (id: number): HistoryList[number] => ({
  ...{ id, videoId: `kites_${id}`, title: `Kites ${id}`, quality: { kind: 'best' } },
  file: `content://${id}#${id}.mp4`,
  finishedAt: new Date(2026, 11, 31 - id, 12).getTime(),
  ...{ durationSeconds: 60, bytes: id * 1000 },
})
const all = Array.from({ length: MANY }, (_, index) => saved(index + 1))
let went: { y?: number; animated?: boolean }[] = []

const drawn = () =>
  screen
    .getAllByTestId(/^spot saved-/)
    .map((view) => Number(String(view.props['testID']).slice(11)))
const page = () => screen.getByTestId('page saved')
/** The whole page, as Android would say it. */
const LENGTH = HEAD + LARGE + Math.ceil((MANY - 1) / 2) * (HIGH + GAP) + 300
const scrollTo = async (y: number) => {
  mockSeen.y = y
  const nativeEvent = {
    contentOffset: { x: 0, y },
    contentSize: { width: 400, height: LENGTH },
    layoutMeasurement: { width: 400, height: 800 },
  }
  await act(async () => void (await fireEvent(page(), 'scroll', { nativeEvent })))
}
/** Where the row of a video begins in the list. */
const topOf = (id: number) => (id === 1 ? 0 : LARGE + GAP + Math.floor((id - 2) / 2) * (HIGH + GAP))
const roomAbove = () => {
  const [first] = screen.getByLabelText('Saved videos').children
  const { style, testID } = (first as ReturnType<typeof screen.getByTestId>).props
  return testID ? 0 : (style as { height: number }).height
}
const press = (name: string | RegExp, role = 'button') =>
  act(async () => void (await fireEvent.press(screen.getByRole(role as 'button', { name }))))

beforeEach(async () => {
  Dimensions.set({ window: { width: 400, height: 800, scale: 2, fontScale: 1 } })
  mockSeen.y = 0
  mockSeen.heights = new Map(all.map(({ id }) => [`saved-${id}`, id === 1 ? LARGE : HIGH]))
  went = []
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true)
  jest.spyOn(grabmux, 'getHistory').mockResolvedValue(all)
  jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation((to) => {
    // The parts beside each other move too, but to the side.
    if (typeof to === 'object' && to && 'y' in to) went.push(to as { y: number })
  })
  await useAppStore.getState().confirmNotice()
  await act(() => showPart('saved'))
  await render(<App />)
  await screen.findAllByRole('button', { name: /^Watch: / })
  // It goes on where the test before has left it.
  await scrollTo(0)
  went = []
})
afterEach(() => jest.restoreAllMocks())

it('knows the places of rows, and what a finger has reached', () => {
  const rows = rowsOf([260, 160, 150, 160, 160, 100], { columns: 2, gap: 20, hasLead: true })
  expect(rows).toEqual([
    { top: 0, height: 260, from: 0, to: 1 },
    { top: 280, height: 160, from: 1, to: 3 },
    { top: 460, height: 160, from: 3, to: 5 },
    { top: 640, height: 100, from: 5, to: 6 },
  ])
  expect([-10, 0, 279, 280, 9999].map((y) => rowAt(rows, y))).toEqual([0, 0, 0, 1, 3])
  const at = (x: number, y: number) => itemAt(rows, 2, x / 400, y)
  expect([at(50, 100), at(50, 300), at(300, 300), at(50, 500)]).toEqual([0, 1, 2, 3])
  // Above the list, in the gap below a row, and beside the last one.
  expect([at(50, -20), at(50, 450), at(390, 700)]).toEqual([0, 2, 5])
  expect(rowsOf([], { columns: 2, gap: 20, hasLead: true })).toEqual([])
})

it('draws only what is near the screen, at both ends and between them', async () => {
  expect(drawn()[0]).toBe(1)
  expect(drawn().length).toBeLessThan(60)
  expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()

  await scrollTo(HEAD + topOf(1000))
  expect(drawn()).toEqual(expect.arrayContaining([1000, 1001, 1006]))
  expect(drawn().length).toBeLessThan(60)
  // Whatever is not drawn takes exactly its room.
  expect(roomAbove()).toBe(topOf(drawn()[0]!) - GAP)

  await scrollTo(LENGTH - 800)
  expect(drawn().at(-1)).toBe(MANY)
  await scrollTo(0)
  expect(drawn()[0]).toBe(1)
  expect(roomAbove()).toBe(0)
})

it('keeps what is in view at its place when a video above it is higher than the others', async () => {
  await scrollTo(HEAD + topOf(1000))
  // The way up goes past one whose file is missing, for example.
  for (const id of [980, 981]) mockSeen.heights.set(`saved-${id}`, HIGH + 50)
  await scrollTo(HEAD + topOf(986))
  const [first] = drawn()
  expect(first).toBeLessThan(980)
  // Two of the rows stand 50 lower than they should, so there is less room above them.
  expect(roomAbove()).toBe(topOf(first!) - GAP - 50)
  expect(went).toEqual([])
  // At the beginning there is no room that could be smaller, so the page moves instead.
  await scrollTo(HEAD + topOf(6) - 50)
  expect(went).toEqual([{ y: HEAD + topOf(6), animated: false }])
})

it('goes to the beginning with a press on the open part', async () => {
  await scrollTo(HEAD + topOf(1000))
  await press('Saved', 'tab')
  expect(went).toEqual([{ y: 0, animated: false }])
  went = []
  // With motion it glides, but only the end of a long way.
  useMotionStore.setState({ hasMotion: true })
  await press('Saved', 'tab')
  expect(went).toEqual([
    { y: 1600, animated: false },
    { y: 0, animated: true },
  ])
})

it('has a handle while a finger scrolls, with the month beside it', async () => {
  await scrollTo(3000)
  // Nobody has touched the page.
  expect(screen.queryByTestId('scroll-handle')).toBeNull()
  await act(async () => void (await fireEvent(page(), 'scrollBeginDrag')))
  await scrollTo(3100)
  const handle = () => screen.queryByTestId('scroll-handle', { includeHiddenElements: true })
  expect(targetOf(handle()!)).toEqual({ width: 48, height: 48 })
  expect(screen.queryByText(/ 20\d\d$/)).toBeNull()

  const at = (pageY: number) => ({ nativeEvent: { pageY, locationY: 20 } })
  await act(async () => void (await fireEvent(handle()!, 'responderGrant', at(100))))
  await act(async () => void (await fireEvent(handle()!, 'responderMove', at(9999))))
  expect(went).toEqual([{ y: LENGTH - 800, animated: false }])
  await scrollTo(HEAD + topOf(500))
  const { finishedAt } = all[499]!
  const month = new Date(finishedAt).toLocaleDateString([], { month: 'long', year: 'numeric' })
  const words = { includeHiddenElements: true }
  expect(screen.getByText(month, words)).toBeTruthy()

  // By size there is no month to name.
  await act(() => useHistoryStore.getState().changeView({ order: 'largest' }))
  await scrollTo(HEAD + topOf(400))
  expect(screen.queryByText(/^\w+ 20\d\d$/, words)).toBeNull()
  await act(async () => void (await fireEvent(handle()!, 'responderRelease')))
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 1700)))
  expect(handle()).toBeNull()
  await act(() => useHistoryStore.getState().changeView({ order: 'newest' }))
}, 20_000)

it('shows the same videos after the phone was turned', async () => {
  await scrollTo(HEAD + topOf(1000))
  const high = tileHeight((800 - 24) / 3 - 16, 1)
  mockSeen.heights = new Map(all.map(({ id }) => [`saved-${id}`, high]))
  const window = { width: 800, height: 400, scale: 2, fontScale: 1 }
  await act(() => Dimensions.set({ window }))
  // Three beside each other now, and none has a row of its own.
  expect(went.at(-1)?.y).toBeCloseTo(HEAD + 333 * (high + GAP))
  expect(drawn()).toEqual(expect.arrayContaining([1000, 1001, 1002]))
  expect(drawn().length).toBeLessThan(30)
})

it('is as long as what the filter leaves', async () => {
  await scrollTo(HEAD + topOf(1000))
  await act(() => useHistoryStore.getState().changeView({ words: 'Kites 199' }))
  const theLast = Array.from({ length: 10 }, (_, index) => 1990 + index)
  expect(drawn()).toEqual([199, 1199, ...theLast])
  expect(roomAbove()).toBe(0)
  await act(() => useHistoryStore.getState().changeView({ words: '' }))
})
