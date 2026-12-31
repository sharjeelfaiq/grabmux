import type { HistoryList } from '@shared/api'
import { useAppStore } from '@shared/ui/app/app-store'
import { WHOLE_HISTORY } from '@shared/ui/saved/history-view'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { AccessibilityInfo, DeviceEventEmitter, StyleSheet, type ViewStyle } from 'react-native'
import type { Box } from '@/features/saved/picture-places'
import { SHADE } from '@/ui/colours'
import { useMotionStore } from '@/ui/motion'
import { players } from '../../native/video'

// The title and the buttons leave while a video plays. Nothing has a place here, so the test says where they are.
const TITLE: Box = { x: 0, y: 0, width: 400, height: 60 }
jest.mock('@/features/saved/picture-places', () => ({
  ...jest.requireActual<object>('@/features/saved/picture-places'),
  boxOf: (view: { props?: { testID?: string } } | null) =>
    view?.props?.testID === 'leaves' ? { x: 0, y: 0, width: 400, height: 60 } : null,
}))

Object.assign(globalThis, {
  grabmux: {
    ...{ onDownloadEvent: () => () => undefined, onQueueChange: () => () => undefined },
    ...{ getPicture: () => Promise.resolve(null), getCollections: () => Promise.resolve([]) },
    ...{ getSavedSubtitles: () => Promise.resolve([]), keepPlace: () => Promise.resolve(null) },
  },
})
const { useHistoryStore } = jest.requireActual<typeof import('@shared/ui/saved/history-store')>(
  '@shared/ui/saved/history-store',
)
const { useWatchStore } = jest.requireActual<typeof import('@shared/ui/watch/watch-store')>(
  '@shared/ui/watch/watch-store',
)
const { WatchPage } = jest.requireActual<typeof import('@/pages/watch-page')>('@/pages/watch-page')

const file = (id: number, ending = 'mp4'): HistoryList[number] => ({
  ...{ id, videoId: `kites_${id}`, title: `Kites ${id}` },
  quality: { kind: ending === 'mp4' ? 'best' : 'photos' } as HistoryList[number]['quality'],
  ...{ file: `content://${id}#${id}.${ending}`, finishedAt: 10 - id, durationSeconds: 60 },
  bytes: 5,
})
const watch = () => useWatchStore.getState()
const picture = () => screen.getByRole('button', { name: /^(Pause|Play)$/ })
const tap = (locationX: number, locationY: number) =>
  fireEvent.press(picture(), { nativeEvent: { locationX, locationY } })
const pass = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)))
/** It counts when no second one has followed. */
const tapOnce = async (x: number, y: number) => {
  await tap(x, y)
  await pass(250)
}
const parts = () => screen.getAllByTestId('leaves', { includeHiddenElements: true })
/** All of them together. */
const areShown = () => {
  const seen = parts().map(({ props }) => ({
    opacity: StyleSheet.flatten<ViewStyle>(props['style'] as ViewStyle)?.opacity,
    takesTouches: props['pointerEvents'] !== 'none',
  }))
  const [first] = seen
  for (const one of seen)
    expect(one).toEqual({ opacity: one.takesTouches ? 1 : 0, takesTouches: first!.takesTouches })
  return first!.takesTouches
}
const recommended = jest.spyOn(AccessibilityInfo, 'getRecommendedTimeoutMillis')
const reader = jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled')

async function open(items = [1, 2].map((id) => file(id))) {
  useMotionStore.setState({ hasMotion: false })
  useHistoryStore.setState({ items, view: WHOLE_HISTORY })
  await act(() => watch().open(items[0]!))
  await render(<WatchPage />)
  await fireEvent(screen.root!, 'layout', { nativeEvent: { layout: { width: 400, height: 800 } } })
  if (items[0]!.file.endsWith('mp4')) await waitFor(() => expect(players).not.toHaveLength(0))
  jest.useFakeTimers({ doNotFake: ['queueMicrotask', 'nextTick'] })
  await act(() => players.forEach((one) => one.load()))
}
beforeEach(() => {
  recommended.mockImplementation((usual) => Promise.resolve(usual))
  reader.mockResolvedValue(false)
})
afterEach(async () => {
  jest.useRealTimers()
  await act(() => useAppStore.getState().openPage('home'))
})

/** Something new, so that the three seconds begin now. */
const begin = async () => {
  await act(() => watch().change({ isPaused: true }))
  await act(() => watch().change({ isPaused: false }))
}

it('leaves after three seconds of playing, and comes back with a pause', async () => {
  await open()
  await begin()
  expect(parts()).toHaveLength(3)
  await pass(2900)
  expect(areShown()).toBe(true)
  await pass(200)
  expect(areShown()).toBe(false)
  // Everywhere else a tap pauses as before.
  await tapOnce(200, 400)
  expect(watch().isPaused).toBe(true)
  expect(areShown()).toBe(true)
  await pass(10_000)
  expect(areShown()).toBe(true)
})

it('comes back with a touch where it was, and that touch does nothing else', async () => {
  await open()
  await begin()
  await pass(3100)
  // It waits for a second tap first.
  await tap(200, TITLE.height - 10)
  expect(areShown()).toBe(false)
  await pass(300)
  expect(areShown()).toBe(true)
  expect(watch().isPaused).toBe(false)
  await pass(3100)
  await tap(20, 10)
  await tap(20, 10)
  expect(screen.getByTestId('marked-heart')).toBeOnTheScreen()
  expect(areShown()).toBe(false)
  await pass(1000)
})

it('comes back with another video, and with a key', async () => {
  await open()
  await begin()
  await pass(3100)
  await act(() => watch().show(1))
  expect(areShown()).toBe(true)
  await act(() => players.forEach((one) => one.load()))
  await pass(3100)
  expect(areShown()).toBe(false)
  await act(() => DeviceEventEmitter.emit('onHWKeyEvent', { eventType: 'left', eventKeyAction: 0 }))
  expect(areShown()).toBe(true)
  await pass(2000)
  // Each key gives it three more seconds.
  await act(() => DeviceEventEmitter.emit('onHWKeyEvent', { eventType: 'left', eventKeyAction: 0 }))
  await pass(2000)
  expect(areShown()).toBe(true)
  await pass(1100)
  expect(areShown()).toBe(false)
})

it('stays while a finger or a keyboard is on it, and while the options are open', async () => {
  await open()
  await begin()
  const [title] = parts()
  for (const [comes, goes] of [
    ['touchStart', 'touchEnd'],
    ['touchStart', 'touchCancel'],
    ['focus', 'blur'],
  ] as const) {
    await fireEvent(title!, comes)
    await pass(5000)
    expect(areShown()).toBe(true)
    await fireEvent(title!, goes)
    await pass(3100)
    expect(areShown()).toBe(false)
    await tapOnce(200, 10)
  }
  await act(() => watch().change({ areOptionsOpen: true }))
  await pass(5000)
  expect(areShown()).toBe(true)
  await act(() => watch().change({ areOptionsOpen: false }))
  await pass(3100)
  expect(areShown()).toBe(false)
  // A keyboard finds the buttons although nobody sees them.
  await fireEvent(title!, 'focus')
  expect(areShown()).toBe(true)
})

it('stays with a screen reader, and as long as Android asks for', async () => {
  reader.mockResolvedValue(true)
  await open()
  await begin()
  await pass(5000)
  expect(areShown()).toBe(true)
  await act(() => useAppStore.getState().openPage('home'))
  jest.useRealTimers()
  await screen.unmount()

  reader.mockResolvedValue(false)
  recommended.mockResolvedValue(30_000)
  await open()
  await begin()
  await pass(29_000)
  expect(areShown()).toBe(true)
  await pass(1500)
  expect(areShown()).toBe(false)
})

it('stays above a photo, which does not play', async () => {
  await open([file(1, 'jpg')])
  await pass(10_000)
  expect(areShown()).toBe(true)
})

it('shows play and pause with different shapes', async () => {
  await open()
  const sign = () => screen.queryByTestId('play-sign', { includeHiddenElements: true })
  const corners = () => StyleSheet.flatten<ViewStyle>(sign()!.props['style'] as ViewStyle)
  expect(sign()).toBeNull()
  await tapOnce(200, 400)
  expect(corners()).toMatchObject({ width: 72, borderRadius: 36 })
  // Without motion it goes at once.
  await tapOnce(200, 400)
  expect(sign()).toBeNull()
  useMotionStore.setState({ hasMotion: true })
  await tapOnce(200, 400)
  await tapOnce(200, 400)
  expect(sign()).toBeTruthy()
  await pass(2000)
  expect(sign()).toBeNull()
})

it('can be read on a white picture', () => {
  const [r, g, b, share] = SHADE.match(/[\d.]+/g)!.map(Number) as [number, number, number, number]
  const light = (value: number) => {
    const part = (value * share + 255 * (1 - share)) / 255
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  }
  const ground = 0.2126 * light(r) + 0.7152 * light(g) + 0.0722 * light(b)
  expect(1.05 / (ground + 0.05)).toBeGreaterThanOrEqual(4.5)
})
