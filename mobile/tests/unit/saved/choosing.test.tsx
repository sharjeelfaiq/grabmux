import type { FailedList, HistoryList } from '@shared/api'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo, ScrollView } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import type { Box } from '@/features/saved/picture-places'
import { spotAt } from '@/features/saved/drag-choice'
import { phone } from '../../native/engine'

// A finger that holds a saved video and goes on over the others. Nothing has a size here, so the test says
// where everything is: two beside each other below a large one, as on a phone.
const mockBoxes: Record<string, Box> = {
  'saved-1': { x: 0, y: 100, width: 400, height: 260 },
  'saved-2': { x: 0, y: 380, width: 200, height: 160 },
  'saved-3': { x: 200, y: 380, width: 200, height: 160 },
  'saved-4': { x: 0, y: 560, width: 200, height: 160 },
  'saved-5': { x: 200, y: 560, width: 200, height: 160 },
  'failed-1': { x: 0, y: 740, width: 200, height: 160 },
}
/** How far the list was moved, in dp. */
let mockScrolled = 0
jest.mock('@/features/saved/picture-places', () => ({
  ...jest.requireActual<object>('@/features/saved/picture-places'),
  boxOf: (view: { props?: { testID?: string; onTouchMove?: unknown } } | null) => {
    if (view?.props?.onTouchMove) {
      return { x: 0, y: 100 - mockScrolled, width: 400, height: 800 }
    }
    const box = mockBoxes[view?.props?.testID?.replace('spot ', '') ?? '']
    if (box) return { ...box, y: box.y - mockScrolled }
    return view && { x: 0, y: 0, width: 400, height: 800 }
  },
}))

const options = { version: '1.0.0', isRelease: false, databaseName: 'choosing.db' }
globalThis.grabmux = startBackend(options).client
const { App } = jest.requireActual<typeof import('@/app')>('@/app')
const { useAppStore } = jest.requireActual<typeof import('@shared/ui/app/app-store')>(
  '@shared/ui/app/app-store',
)
const { useWatchStore } = jest.requireActual<typeof import('@shared/ui/watch/watch-store')>(
  '@shared/ui/watch/watch-store',
)
const { goBack, showPart } = jest.requireActual<typeof import('@/features/app/place-store')>(
  '@/features/app/place-store',
)

const saved = (id: number): HistoryList[number] => ({
  ...{ id, videoId: `kites_0000${id}`, title: `Kites ${id}`, quality: { kind: 'best' } },
  ...{ file: `content://${id}#${id}.mp4`, finishedAt: 10 - id, durationSeconds: 60 },
  bytes: 1024 ** 2,
})
const refused = {
  ...{ id: 1, videoId: 'refused_001', title: 'Refused' },
  ...{ quality: { kind: 'best' }, failedAt: 1, failure: 'refused' },
} as unknown as FailedList[number]

const name = (title: string) => `Choose: ${title}`
const ticks = () => screen.queryAllByRole('checkbox', { name: /^Choose: /, checked: true })
const chosen = () =>
  ticks().map((tick) => String(tick.props['accessibilityLabel']).replace(name(''), ''))
const press = (label: string | RegExp) =>
  act(async () => void (await fireEvent.press(screen.getByRole('button', { name: label }))))
const list = () => screen.getByLabelText('Saved videos')
const holdOn = (label: string) =>
  act(async () => void (await fireEvent(screen.getByLabelText(label), 'longPress')))
const moveTo = (pageX: number, pageY: number) =>
  act(async () => void (await fireEvent(list(), 'touchMove', { nativeEvent: { pageX, pageY } })))
const letGo = () => act(async () => void (await fireEvent(list(), 'touchEnd')))
const wait = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

beforeEach(async () => {
  mockScrolled = 0
  phone.felt.length = 0
  phone.shared.length = 0
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true)
  jest.spyOn(grabmux, 'getHistory').mockResolvedValue([1, 2, 3, 4, 5].map(saved))
  jest.spyOn(grabmux, 'getFailed').mockResolvedValue([refused])
  jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation((to) => {
    mockScrolled = (to as { y: number }).y
  })
  await useAppStore.getState().confirmNotice()
  await act(() => showPart('saved'))
  await render(<App />)
  await screen.findByRole('button', { name: 'Watch: Kites 2' })
})
afterEach(() => jest.restoreAllMocks())

it('finds the last one that a finger has reached', () => {
  const boxes = Object.values(mockBoxes)
  const at = (x: number, y: number) => spotAt(boxes, x, y)
  expect([at(50, 200), at(50, 400), at(300, 400), at(50, 600)]).toEqual([0, 1, 2, 3])
  // Above the list, in the gap below a row, and beside the last one.
  expect([at(50, 20), at(50, 550), at(390, 800)]).toEqual([0, 2, 5])
})

it('chooses all on the way of a finger, and lets them go on the way back', async () => {
  await holdOn('Watch: Kites 2')
  expect(phone.felt).toEqual(['hold'])
  expect(chosen()).toEqual(['Kites 2'])
  expect(screen.getByText(/^1 chosen, 1(\.0)? MB$/)).toBeOnTheScreen()
  await moveTo(300, 600)
  expect(chosen()).toEqual(['Kites 2', 'Kites 3', 'Kites 4', 'Kites 5'])
  await moveTo(300, 400)
  expect(chosen()).toEqual(['Kites 2', 'Kites 3'])
  // Also upwards from where it began.
  await moveTo(50, 200)
  expect(chosen()).toEqual(['Kites 1', 'Kites 2'])
  await letGo()
  await moveTo(300, 600)
  expect(chosen()).toEqual(['Kites 1', 'Kites 2'])

  // A press adds and takes out, and plays nothing. Holding a chosen one takes out on the way.
  await act(async () => void (await fireEvent.press(screen.getByLabelText(name('Kites 5')))))
  expect(chosen()).toEqual(['Kites 1', 'Kites 2', 'Kites 5'])
  expect(useWatchStore.getState().list).toBeNull()
  await holdOn(name('Kites 1'))
  await moveTo(300, 400)
  await letGo()
  expect(chosen()).toEqual(['Kites 5'])
  await act(async () => void (await fireEvent.press(screen.getByLabelText(name('Kites 5')))))
  expect(screen.getByRole('button', { name: 'Watch: Kites 5' })).toBeOnTheScreen()
})

it('moves the list on near an edge, and chooses what comes there', async () => {
  await holdOn('Watch: Kites 2')
  await moveTo(50, 520)
  expect(chosen()).toEqual(['Kites 2'])
  // The bar covers the lower edge of the page, so this is close to its end.
  await moveTo(50, 690)
  await wait(150)
  expect(mockScrolled).toBeGreaterThan(20)
  expect(chosen().length).toBeGreaterThan(2)
  await letGo()
  const before = mockScrolled
  await wait(60)
  expect(mockScrolled).toBe(before)
})

it('stands still under a finger that chooses, and has no swipe to the other parts', async () => {
  const pages = () => screen.root!.queryAll((one) => one.props['scrollEnabled'] === false).length
  const usual = pages()
  await holdOn('Watch: Kites 2')
  const held = pages()
  expect(held).toBeGreaterThan(usual + 1)
  await letGo()
  expect(pages()).toBeLessThan(held)
  expect(pages()).toBeGreaterThan(usual)
  await act(() => void goBack())
  expect(pages()).toBe(usual)
  expect(screen.getByRole('button', { name: 'Watch: Kites 2' })).toBeOnTheScreen()
})

it('has a second way in the menu, and one line for all of them', async () => {
  await press('More: Kites 1')
  await press('Select: Kites 1')
  await press('Choose all')
  expect(chosen()).toHaveLength(6)
  expect(screen.getByText(/^6 chosen, 5(\.0)? MB$/)).toBeOnTheScreen()
  expect(screen.getByText('1 of them can only be removed from the list.')).toBeOnTheScreen()
  // The menus of single videos are not in the way of a screen reader.
  expect(screen.queryByRole('button', { name: 'More: Kites 1' })).toBeNull()
  await press('Share')
  expect(phone.shared).toEqual([
    'content://1 content://2 content://3 content://4 content://5 video/mp4',
  ])

  const remove = jest.spyOn(grabmux, 'removeFromHistory').mockResolvedValue([])
  const removeFailed = jest.spyOn(grabmux, 'removeFailed').mockResolvedValue([])
  await press(/^More: 6 chosen/)
  await press('Remove from list')
  expect(remove).toHaveBeenCalledWith({ ids: [1, 2, 3, 4, 5] })
  expect(removeFailed).toHaveBeenCalledWith({ ids: [1] })
  expect(screen.getByText(/^Removed from the history: 6 videos/)).toBeOnTheScreen()
  expect(screen.queryByText(/chosen/)).toBeNull()
})

it('deletes the files of all after one question', async () => {
  const ask = jest.spyOn(grabmux, 'deleteSavedFiles').mockResolvedValue([])
  await holdOn('Watch: Kites 2')
  await moveTo(300, 400)
  await letGo()
  await press('Delete files')
  expect(screen.getByText('Delete these 2 files?')).toBeOnTheScreen()
  expect(ask).not.toHaveBeenCalled()
  await press('Delete the files')
  expect(ask).toHaveBeenCalledWith({ ids: [2, 3] })
})
