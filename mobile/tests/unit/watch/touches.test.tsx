import { FAVOURITES, type HistoryList } from '@shared/api'
import { useAppStore } from '@shared/ui/app/app-store'
import { WHOLE_HISTORY } from '@shared/ui/saved/history-view'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { players } from '../../native/video'

// What fingers do on the picture of a video. How it looks is tried in scripts/emulator/watch-tests.mjs.
const changeCollections = jest.fn(() => Promise.resolve([]))
Object.assign(globalThis, {
  grabmux: {
    ...{ onDownloadEvent: () => () => undefined, onQueueChange: () => () => undefined },
    ...{ getPicture: () => Promise.resolve(null), getCollections: () => Promise.resolve([]) },
    changeCollections,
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
  // The list is read again after each change, and keeps what this test has put there.
  useHistoryStore.setState({ items, view: WHOLE_HISTORY, load: () => Promise.resolve() })
  changeCollections.mockClear()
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

const isFavourite = (at = 0) =>
  useHistoryStore.getState().items?.[at]?.collections?.includes(FAVOURITES.id) === true
const heart = () => screen.queryByTestId('marked-heart')

it.each([LEFT, MIDDLE, RIGHT])(
  'marks a favourite with a double tap at %i of 400',
  async (place) => {
    await open()
    await tap(place)
    await pass(100)
    expect(isFavourite()).toBe(false)
    await tap(place)
    expect(isFavourite()).toBe(true)
    // The button at the side changes with it, and the heart is where the finger was.
    expect(screen.getByLabelText('Favourite').props['accessibilityState']).toEqual({
      checked: true,
    })
    expect(heart()).toHaveStyle({ left: place - 44, top: 300 - 44 })
    await pass(1000)
    expect(heart()).toBeNull()
    // It has gone on playing, and nowhere else.
    expect(player().playing).toBe(true)
    expect(player().currentTime).toBe(30)
    expect(watch().at).toBe(0)
  },
)

it('never takes a favourite back with a tap too many', async () => {
  await open()
  for (let i = 0; i < 3; i++) {
    await tap(MIDDLE)
    await pass(200)
  }
  expect(isFavourite()).toBe(true)
  await pass(1000)
  // The third one has not paused it.
  expect(player().playing).toBe(true)
  await tap(LEFT)
  await tap(LEFT)
  expect(isFavourite()).toBe(true)
  expect(heart()).toBeOnTheScreen()
  expect(changeCollections).toHaveBeenCalledTimes(1)
})

it('marks a video that is paused, and leaves it paused', async () => {
  await open()
  await act(() => watch().change({ isPaused: true }))
  await tap(MIDDLE)
  await tap(MIDDLE)
  await pass(1000)
  expect(isFavourite()).toBe(true)
  expect(player().playing).toBe(false)
})

it('says it when it could not be marked', async () => {
  changeCollections.mockRejectedValueOnce(new Error('full'))
  await open()
  await tap(MIDDLE)
  await tap(MIDDLE)
  await pass(1000)
  expect(watch().note).toContain('could not be changed')
})

it('pauses with one tap after a quarter of a second, wherever it is', async () => {
  await open()
  for (const place of [LEFT, MIDDLE, RIGHT]) {
    await tap(place)
    expect(player().playing).toBe(true)
    await pass(250)
    expect(player().playing).toBe(false)
    // Too slow for a double tap.
    await tap(place)
    await pass(300)
    expect(player().playing).toBe(true)
  }
  expect(isFavourite()).toBe(false)
})

it('plays twice as fast while a side is held, also after a tap, and never in the middle', async () => {
  await open()
  const hold = (locationX: number) =>
    fireEvent(picture(), 'longPress', { nativeEvent: { locationX, locationY: 300 } })
  for (const side of [LEFT, RIGHT]) {
    await tap(side)
    await hold(side)
    expect(player().playbackRate).toBe(2)
    await pass(1000)
    expect(player().playing).toBe(true)
    await fireEvent(picture(), 'pressOut', { nativeEvent: {} })
    expect(player().playbackRate).toBe(1)
  }
  await hold(MIDDLE)
  expect(player().playbackRate).toBe(1)
  expect(watch().areOptionsOpen).toBe(true)
  expect(isFavourite()).toBe(false)
})

it('does nothing to the next video with a tap that was meant for this one', async () => {
  await open()
  await tap(RIGHT)
  await act(() => watch().show(1))
  await pass(300)
  expect(watch()).toMatchObject({ at: 1, isPaused: false })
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
  await press('Add to favourites')
  expect(isFavourite()).toBe(true)
  await press('Options')
  await press('Remove from favourites')
  expect(isFavourite()).toBe(false)
  // Two taps belong to a screen reader itself, so it says the name.
  expect(picture().props['accessibilityActions']).toEqual([
    { name: 'favourite', label: 'Add to favourites' },
  ])
  await fireEvent(picture(), 'accessibilityAction', { nativeEvent: { actionName: 'favourite' } })
  expect(isFavourite()).toBe(true)
  await press('Options')
  const fill = () => screen.getByRole('switch', { name: 'Fill the screen' })
  expect(fill()).not.toBeChecked()
  await fireEvent.press(fill())
  expect(fill()).toBeChecked()
  expect(scale()).toBeCloseTo(3.556, 2)
})
