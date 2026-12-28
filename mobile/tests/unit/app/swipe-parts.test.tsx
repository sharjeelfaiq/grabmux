import type { HistoryList } from '@shared/api'
import { STATUS_NAME } from '@shared/facts/statuses/status'
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native'
import { Animated, I18nManager, Keyboard, StyleSheet, type ViewStyle } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import engine, { phone } from '../../native/engine'
import { whatsapp } from '../../native/statuses'
import { openTab } from '../screens'

// The whole app with the real backend. Fingers are tried in scripts/emulator/swipe-tests.mjs.
const options = { version: '1.0.0', isRelease: false, databaseName: 'swipe.db' }
globalThis.grabmux = startBackend(options).client
const { App } = jest.requireActual<typeof import('@/app')>('@/app')
const { useAppStore } = jest.requireActual<typeof import('@shared/ui/app/app-store')>(
  '@shared/ui/app/app-store',
)
const { useHistoryStore } = jest.requireActual<typeof import('@shared/ui/saved/history-store')>(
  '@shared/ui/saved/history-store',
)
const { useStatusStore } = jest.requireActual<typeof import('@/features/statuses/status-store')>(
  '@/features/statuses/status-store',
)
const { useScrollPlace } =
  jest.requireActual<typeof import('@/pages/scroll-place')>('@/pages/scroll-place')
const { showPart } = jest.requireActual<typeof import('@/features/app/place-store')>(
  '@/features/app/place-store',
)

const WIDTH = 400
const HEIGHT = 700
const row = () => screen.getByTestId('parts')
const at = (x: number) => ({
  nativeEvent: { contentOffset: { x, y: 0 }, layoutMeasurement: { width: WIDTH, height: HEIGHT } },
})
const marked = () => screen.getByRole('tab', { selected: true }).props.accessibilityLabel as string
const read = jest.spyOn(engine, 'listStatuses')

/** Android moves the row by itself and tells where it is. */
async function drag(...places: number[]) {
  await fireEvent(row(), 'scrollBeginDrag', at(places[0]!))
  for (const x of places) await fireEvent(row(), 'scroll', at(x))
}
const letGoAt = (x: number) => fireEvent(row(), 'momentumScrollEnd', at(x))

const saved: HistoryList[number] = {
  ...{ id: 1, videoId: 'kites_00001', title: 'Kites', quality: { kind: 'best' } },
  ...{ file: 'content://1#1.mp4', finishedAt: 1, durationSeconds: 60, bytes: 5 },
}
async function start(installed: typeof whatsapp.installed) {
  whatsapp.installed = installed
  jest.spyOn(grabmux, 'getHistory').mockResolvedValue([saved])
  await useAppStore.getState().confirmNotice()
  await act(() => showPart('saved'))
  await render(<App />)
  await waitFor(() => expect(marked()).toBe('Saved'))
  await screen.findByRole('header', { name: 'Saved' })
  await waitFor(() =>
    expect(useStatusStore.getState().apps).toHaveLength(whatsapp.installed.length),
  )
  await fireEvent(row().parent!, 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: WIDTH, height: HEIGHT } },
  })
  read.mockClear()
}
afterEach(() => void (I18nManager.isRTL = false))

it('goes to the part beside it, and the bar goes along', async () => {
  await start(['com.whatsapp'])
  await drag(0, 100)
  expect(marked()).toBe('Saved')
  // The next one is there already, but WhatsApp's folder is not read for it.
  expect(screen.getByRole('header', { name: 'Statuses' })).toBeTruthy()
  await fireEvent(row(), 'scroll', at(260))
  expect(marked()).toBe(STATUS_NAME)
  expect(read).not.toHaveBeenCalled()
  await letGoAt(400)
  await waitFor(() => expect(read).toHaveBeenCalledTimes(1))
  expect(screen.queryByRole('header', { name: 'Saved' })).toBeNull()

  await drag(400, 700)
  await letGoAt(800)
  expect(marked()).toBe('Downloading')
  expect(useStatusStore.getState().isOpen).toBe(false)
  await drag(800, 500)
  await letGoAt(400)
  expect(marked()).toBe(STATUS_NAME)
})

it('has the third part ready for a second swipe that begins before the first one has ended', async () => {
  await start(['com.whatsapp'])
  await drag(0, 300, 390)
  await drag(390, 500)
  expect(screen.getByRole('header', { name: 'Downloading' })).toBeTruthy()
  await letGoAt(800)
  expect(marked()).toBe('Downloading')
  expect(read).not.toHaveBeenCalled()
})

it('gives one light tap when letting go would count, and none without a finger', async () => {
  await start(['com.whatsapp'])
  phone.felt.length = 0
  await drag(0, 100, 190)
  expect(phone.felt).toEqual([])
  await fireEvent(row(), 'scroll', at(210))
  await fireEvent(row(), 'scroll', at(260))
  expect(phone.felt).toEqual(['pass'])
  await fireEvent(row(), 'scrollEndDrag', at(260))
  await letGoAt(400)
  // A press on the bar, a screen reader or a flick that Android finishes.
  await fireEvent(row(), 'scroll', at(700))
  await letGoAt(800)
  expect(phone.felt).toEqual(['pass'])
})

it('stays when the finger lets go early, and reads nothing for it', async () => {
  await start(['com.whatsapp'])
  await drag(0, 230, 90)
  expect(marked()).toBe('Saved')
  await letGoAt(0)
  expect(marked()).toBe('Saved')
  expect(screen.queryByRole('header', { name: 'Statuses' })).toBeNull()
  expect(read).not.toHaveBeenCalled()
})

it('goes straight to Downloading without WhatsApp, and never further', async () => {
  await start([])
  await drag(0, 300)
  await letGoAt(400)
  expect(marked()).toBe('Downloading')
  await drag(400, 430)
  await letGoAt(430)
  expect(marked()).toBe('Downloading')
  await drag(400, 0)
  await letGoAt(-20)
  expect(marked()).toBe('Saved')
})

it('still changes with a press on the bar, and moves without a finger for a screen reader', async () => {
  await start(['com.whatsapp'])
  await openTab('Downloading')
  await fireEvent(row(), 'scroll', at(800))
  expect(marked()).toBe('Downloading')
  expect(screen.queryByRole('header', { name: 'Statuses' })).toBeNull()

  await fireEvent(row(), 'scroll', at(500))
  expect(screen.getByRole('header', { name: 'Statuses' })).toBeTruthy()
  await letGoAt(400)
  expect(marked()).toBe(STATUS_NAME)
})

it('makes the parts beside it ready, and does no work for them until they are shown', async () => {
  const hidden = { includeHiddenElements: true }
  await start([])
  await openTab('Downloading')
  await waitFor(() => expect(screen.getByText('Kites', hidden)).toBeTruthy(), { timeout: 5000 })
  expect(screen.queryByText('Kites')).toBeNull()
  await act(() => useHistoryStore.setState({ items: [{ ...saved, title: 'Owls' }] }))
  expect(screen.getByText('Kites', hidden)).toBeTruthy()
  await drag(400, 300)
  expect(screen.getByText('Owls')).toBeTruthy()
})

it('keeps the place of a page, also when Android says that a hidden one is at its beginning', async () => {
  const place = { y: 0 }
  const { result } = await renderHook(() => useScrollPlace(place))
  const scrolledTo = (y: number, height: number) =>
    result.current.onScroll({
      nativeEvent: { contentOffset: { x: 0, y }, layoutMeasurement: { width: WIDTH, height } },
    } as never)
  scrolledTo(420, HEIGHT)
  scrolledTo(0, 0)
  expect(place.y).toBe(420)
})

describe('the mark of the open part', () => {
  /** Where the tabs are, from the left. */
  const TABS = { Saved: 10, [STATUS_NAME]: 90, Downloading: 180 }
  const markAt = () => {
    const style = StyleSheet.flatten(screen.getByTestId('bar-mark').props['style'] as ViewStyle)
    return (style!.transform as { translateX: number }[])[0]!.translateX
  }
  async function startWithTabs() {
    await start(['com.whatsapp'])
    for (const [name, x] of Object.entries(TABS)) {
      const layout = { x, y: 0, width: 80, height: 64 }
      await fireEvent(screen.getByRole('tab', { name }), 'layout', { nativeEvent: { layout } })
    }
  }

  it('is behind its sign, goes with a finger without the app, and calmly after a press', async () => {
    const follow = jest.spyOn(Animated, 'attachNativeEvent')
    const spring = jest.spyOn(Animated, 'spring')
    await startWithTabs()
    // 56 wide in the middle of a tab that is 80 wide.
    expect(markAt()).toBe(TABS.Saved + 12)

    // Android itself moves it, from the place of the row.
    const detach = jest.fn()
    follow.mockReturnValue({ detach })
    await drag(0, 100)
    expect(follow.mock.calls[0]!.slice(1, 3)).toEqual([
      'onScroll',
      [{ nativeEvent: { contentOffset: { x: expect.any(Animated.Value) } } }],
    ])
    expect(detach).not.toHaveBeenCalled()
    await letGoAt(400)
    expect(detach).toHaveBeenCalledTimes(1)

    spring.mockClear()
    await openTab('Downloading')
    expect(spring.mock.calls.map(([, { toValue }]) => toValue)).toEqual([800])
    follow.mockRestore()
    spring.mockRestore()
  })

  it('begins on the right in a language that is read from there', async () => {
    I18nManager.isRTL = true
    await startWithTabs()
    expect(markAt()).toBe(TABS.Saved + 12)
  })
})

it('does not swipe while the keyboard is open', async () => {
  const listeners: (() => void)[] = []
  jest.spyOn(Keyboard, 'addListener').mockImplementation((name, listener) => {
    if (name === 'keyboardDidShow') listeners.push(() => listener({ endCoordinates: {} } as never))
    return { remove: () => undefined } as never
  })
  await start([])
  expect(row().props.scrollEnabled).toBe(true)
  await act(() => listeners.forEach((tell) => tell()))
  expect(row().props.scrollEnabled).toBe(false)
})

it('begins on the right in a language that is read from there', async () => {
  I18nManager.isRTL = true
  await start([])
  // Downloading is on the left of Saved.
  await drag(400, 100)
  await letGoAt(0)
  expect(marked()).toBe('Downloading')
})
