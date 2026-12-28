import type { HistoryList } from '@shared/api'
import { useAppStore } from '@shared/ui/app/app-store'
import { WHOLE_HISTORY } from '@shared/ui/saved/history-view'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { players } from '../../native/video'

// What fingers do on the picture of a video. How it looks is tried in scripts/emulator/watch-tests.mjs.
Object.assign(globalThis, {
  grabmux: {
    ...{ onDownloadEvent: () => () => undefined, onQueueChange: () => () => undefined },
    ...{ getPicture: () => Promise.resolve(null), getCollections: () => Promise.resolve([]) },
    ...{ getSavedSubtitles: () => Promise.resolve([]), keepPlace: () => Promise.resolve(null) },
  },
})
// The stores listen to it as soon as they are loaded.
const { useHistoryStore } = jest.requireActual<typeof import('@shared/ui/saved/history-store')>(
  '@shared/ui/saved/history-store',
)
const { useWatchStore } = jest.requireActual<typeof import('@shared/ui/watch/watch-store')>(
  '@shared/ui/watch/watch-store',
)
const { WatchPage } = jest.requireActual<typeof import('@/pages/watch-page')>('@/pages/watch-page')

const [LEFT, MIDDLE, RIGHT] = [40, 200, 360]
const wide = { isSupported: true, size: { width: 1600, height: 900 } }
const file = (id: number): HistoryList[number] => ({
  ...{ id, videoId: `kites_${id}`, title: `Kites ${id}`, quality: { kind: 'best' } },
  ...{ file: `content://${id}#${id}.mp4`, finishedAt: 10 - id, durationSeconds: 60, bytes: 5 },
})
const watch = () => useWatchStore.getState()
const player = () => players[0]!
const picture = () => screen.getByRole('button', { name: /^(Pause|Play)$/ })
const tap = (locationX: number) =>
  fireEvent.press(picture(), { nativeEvent: { locationX, locationY: 300 } })
const pass = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)))
const scale = () => {
  const { transform } = StyleSheet.flatten(screen.getByTestId('scaled').props['style']) as {
    transform: [{ scale: number }]
  }
  return transform[0].scale
}

async function open(track = wide) {
  const items = [1, 2].map(file)
  useHistoryStore.setState({ items, view: WHOLE_HISTORY })
  await act(() => watch().open(items[0]!))
  await render(<WatchPage />)
  await fireEvent(screen.root!, 'layout', { nativeEvent: { layout: { width: 400, height: 800 } } })
  await waitFor(() => expect(players).not.toHaveLength(0))
  await act(() => players.forEach((one) => one.load(track)))
  player().currentTime = 30
  jest.useFakeTimers({ doNotFake: ['queueMicrotask', 'nextTick'] })
}
afterEach(async () => {
  jest.useRealTimers()
  await act(() => useAppStore.getState().openPage('home'))
})

it('goes 10 seconds with a double tap at the side, and further with each tap after it', async () => {
  await open()
  await tap(RIGHT)
  await pass(100)
  await tap(RIGHT)
  expect(player().currentTime).toBe(40)
  expect(screen.getByText('10 seconds on')).toBeOnTheScreen()
  await pass(400)
  await tap(RIGHT)
  expect(player().currentTime).toBe(50)
  expect(screen.getByText('20 seconds on')).toBeOnTheScreen()
  await pass(1000)
  expect(screen.queryByText(/seconds on/)).toBeNull()
  await tap(LEFT)
  await tap(LEFT)
  expect(player().currentTime).toBe(40)
  expect(screen.getByText('10 seconds back')).toBeOnTheScreen()
  await pass(1000)
  // None of it has paused the video.
  expect(player().playing).toBe(true)
  expect(watch().at).toBe(0)
})

it('pauses at once in the middle, and at the side when no second tap follows', async () => {
  await open()
  await tap(MIDDLE)
  expect(player().playing).toBe(false)
  await tap(MIDDLE)
  expect(player().playing).toBe(true)
  await tap(LEFT)
  expect(player().playing).toBe(true)
  await pass(250)
  expect(player().playing).toBe(false)
  // Too slow for a double tap.
  await tap(LEFT)
  await pass(300)
  await tap(LEFT)
  await pass(300)
  expect(player().playing).toBe(false)
  expect(player().currentTime).toBe(30)
})

it('does nothing to the next video with a tap that was meant for this one', async () => {
  await open()
  await tap(RIGHT)
  await act(() => watch().show(1))
  await pass(300)
  expect(watch()).toMatchObject({ at: 1, isPaused: false })
})

it('stops at the beginning and at the end, and goes to no other video', async () => {
  await open()
  await act(() => watch().change({ after: 'next' }))
  player().currentTime = 4
  await tap(LEFT)
  await tap(LEFT)
  expect(player().currentTime).toBe(0)
  await pass(1000)
  player().currentTime = 55
  await tap(RIGHT)
  await tap(RIGHT)
  expect(player().currentTime).toBeCloseTo(59.9)
  expect(watch()).toMatchObject({ at: 0, isPaused: true })
})

it('shows the picture under the finger while the line is dragged', async () => {
  await open()
  await act(() => watch().change({ after: 'next' }))
  const line = screen.getByLabelText('Position')
  await fireEvent(line, 'layout', { nativeEvent: { layout: { width: 200 } } })
  await fireEvent(line, 'responderGrant', { nativeEvent: { locationX: 50, pageX: 70 } })
  expect(player().currentTime).toBe(15)
  expect(player().scrubbingModeOptions).toEqual({ scrubbingModeEnabled: true })
  expect(screen.getByText('0:15')).toBeOnTheScreen()
  // The player stops meanwhile, however long it takes, and that is no pause by the user.
  await pass(3000)
  await act(() => player().turn(false))
  await fireEvent(line, 'responderMove', { nativeEvent: { pageX: 400 } })
  await act(() => player().send('playToEnd'))
  expect(watch()).toMatchObject({ at: 0, isPaused: false })
  await fireEvent(line, 'responderRelease', { nativeEvent: { pageX: 120 } })
  expect(player().currentTime).toBe(30)
  expect(player().scrubbingModeOptions).toEqual({ scrubbingModeEnabled: false })
  expect(player().seekTolerance).toEqual({ toleranceBefore: 0, toleranceAfter: 0 })
  expect(screen.queryByText('0:30')).toBeNull()
  expect(watch().isPaused).toBe(false)
})

const fingers = (apart: number) => ({
  nativeEvent: {
    touches: [
      { pageX: 200, pageY: 400 - apart / 2 },
      { pageX: 200, pageY: 400 + apart / 2 },
    ],
  },
})
const room = () => screen.getByTestId('pinch')
async function pinch(from: number, to: number) {
  await fireEvent(room(), 'responderGrant', fingers(from))
  await fireEvent(room(), 'responderMove', fingers(to))
  const during = scale()
  await fireEvent(room(), 'responderEnd', { nativeEvent: { touches: [] } })
  return during
}

it('fills the screen with two fingers, and shows the picture whole again', async () => {
  await open()
  expect(scale()).toBe(1)
  // 1600 x 900 is 400 x 225 there, and 800 is 3.56 times as high.
  expect(await pinch(100, 200)).toBe(2)
  expect(scale()).toBeCloseTo(3.556, 2)
  expect(await pinch(300, 150)).toBeCloseTo(1.778, 2)
  expect(scale()).toBe(1)
  // Too little to mean it.
  await pinch(200, 210)
  expect(scale()).toBe(1)
  expect(watch()).toMatchObject({ at: 0, isPaused: false, areOptionsOpen: false, isFast: false })
})

it('takes only two fingers for that, and leaves one to the swipe', async () => {
  await open()
  const { onStartShouldSetResponderCapture: takes } = room().props as {
    onStartShouldSetResponderCapture: (event: object) => boolean
  }
  expect(takes(fingers(100))).toBe(true)
  const [one] = fingers(100).nativeEvent.touches
  expect(takes({ nativeEvent: { touches: [one] } })).toBe(false)
  expect(takes({ nativeEvent: { touches: [one, one, one] } })).toBe(false)
})

it('keeps the choice for the next video, and forgets it with the page', async () => {
  await open()
  await pinch(100, 200)
  await act(() => watch().show(1))
  expect(watch().fills).toBe(true)
  await act(() => useAppStore.getState().openPage('home'))
  expect(watch().fills).toBeNull()
})

it('has a second way for each of them in Options', async () => {
  await open()
  const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
  await press('Options')
  await press('Forward 10 seconds')
  await press('Forward 10 seconds')
  expect(player().currentTime).toBe(50)
  await press('Back 10 seconds')
  expect(player().currentTime).toBe(40)
  const fill = () => screen.getByRole('switch', { name: 'Fill the screen' })
  expect(fill()).not.toBeChecked()
  await fireEvent.press(fill())
  expect(fill()).toBeChecked()
  expect(scale()).toBeCloseTo(3.556, 2)
})
