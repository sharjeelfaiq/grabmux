import type { HistoryList } from '@shared/api'
import { WHOLE_HISTORY } from '@shared/ui/saved/history-view'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Animated, StyleSheet, View } from 'react-native'
import type { Box } from '@/features/saved/picture-places'
import { useMotionStore } from '@/ui/motion'
import engine from '../../native/engine'
import { player } from '../../native/listening'

// What a finger does on the line of the player. How it looks is tried in scripts/emulator/listen-tests.mjs.
const LINE: Box = { x: 16, y: 700, width: 64, height: 36 }
jest.mock('@/features/saved/picture-places', () => ({
  ...jest.requireActual<object>('@/features/saved/picture-places'),
  boxOf: (view: unknown) => (view ? LINE : null),
}))
Object.assign(globalThis, {
  grabmux: {
    ...{ onDownloadEvent: () => () => undefined, onQueueChange: () => () => undefined },
    ...{ getPicture: () => Promise.resolve(null), getCollections: () => Promise.resolve([]) },
    ...{ keepPlace: () => Promise.resolve(null) },
  },
})
const { useHistoryStore } = jest.requireActual<typeof import('@shared/ui/saved/history-store')>(
  '@shared/ui/saved/history-store',
)
const { plugSound, useListenStore } = jest.requireActual<
  typeof import('@shared/ui/listen/listen-store')
>('@shared/ui/listen/listen-store')
const { followPlayer, soundOutput } = jest.requireActual<
  typeof import('@/features/listen/sound-output')
>('@/features/listen/sound-output')
const { ListenLine } = jest.requireActual<typeof import('@/features/listen/listen-line')>(
  '@/features/listen/listen-line',
)
const { ListenPanel } = jest.requireActual<typeof import('@/features/listen/listening')>(
  '@/features/listen/listening',
)
const { hearHeight, pullDown, usePlayerWay, way } = jest.requireActual<
  typeof import('@/features/listen/player-way')
>('@/features/listen/player-way')

const HEIGHT = 500
const WIDTH = 200
const sound = (id: number): HistoryList[number] => ({
  ...{ id, videoId: `song_${id}`, title: `Song ${id}`, quality: { kind: 'audio' } },
  ...{ file: `content://${id}#${id}.m4a`, finishedAt: 10 - id, durationSeconds: 60, bytes: 5 },
})
const store = () => useListenStore.getState()
// The large view has the same name.
const line = () => screen.getAllByLabelText('Listening', { includeHiddenElements: true })[0]!
const share = () => (way as unknown as { __getValue: () => number }).__getValue()
const isLargeShown = () => screen.queryByRole('combobox', { name: /^Order: / }) !== null
/** How far the titles are moved. */
const aside = () => {
  const moved = screen
    .getByRole('button', { name: /^Show player/ })
    .children.map((child) => (child as ReturnType<typeof line>).props['style'] as object)
  const { transform } = StyleSheet.flatten(moved[0]) as { transform: [{ translateX: number }] }
  return transform[0].translateX
}

/** Goes from the middle of the line by so much, in ten steps of so many milliseconds. */
async function drag(x: number, y: number, ms = 60, lets: 'go' | 'cancel' | 'hold' = 'go') {
  const at = (step: number) => {
    const touch = { pageX: 150 + (x * step) / 10, pageY: 720 + (y * step) / 10 }
    return { nativeEvent: { ...touch, timestamp: 1000 + step * ms, touches: [touch] } }
  }
  const { props } = line()
  const ask = async (name: string, step: number) => {
    let answer: unknown
    await act(() => void (answer = (props[name] as (event: object) => unknown)(at(step))))
    return answer
  }
  await ask('onStartShouldSetResponderCapture', 0)
  let first = 1
  while (first <= 10 && !(await ask('onMoveShouldSetResponderCapture', first))) first++
  // A touch that is no swipe belongs to what is below the finger.
  if (first > 10) return false
  await fireEvent(line(), 'responderGrant', at(first))
  for (let step = first; step <= 10; step++) await fireEvent(line(), 'responderMove', at(step))
  if (lets === 'go') await fireEvent(line(), 'responderRelease', at(10))
  if (lets === 'cancel') await fireEvent(line(), 'responderTerminate', at(10))
  return true
}
async function listen(count: number, first = 1) {
  const items = Array.from({ length: count }, (_, index) => sound(index + 1))
  useHistoryStore.setState({ items, view: WHOLE_HISTORY })
  await act(() => store().open(items[first - 1]!))
  await render(
    <View>
      <ListenLine isCard />
      <ListenPanel />
    </View>,
  )
  await fireEvent(screen.getByRole('button', { name: /^Show player/ }), 'layout', {
    nativeEvent: { layout: { width: WIDTH, height: 48 } },
  })
}
const feel = jest.spyOn(engine, 'feel')
beforeAll(() => {
  plugSound(soundOutput)
  followPlayer()
})
beforeEach(() => feel.mockClear())
afterEach(() => act(() => store().close()))

it('follows a finger that pulls the line up, and opens when it lets go far enough', async () => {
  await listen(3)
  await act(async () => void (await drag(0, -60, 60, 'hold')))
  expect(isLargeShown()).toBe(true)
  await act(() => hearHeight(HEIGHT))
  await drag(0, -250, 60, 'hold')
  expect(share()).toBeCloseTo(0.5)
  expect(usePlayerWay.getState().state).toBe('moving')
  expect(feel).toHaveBeenCalledTimes(1)
  expect(feel).toHaveBeenCalledWith('pass')
  await fireEvent(line(), 'responderRelease', {
    nativeEvent: { pageX: 150, pageY: 470, timestamp: 1700, touches: [] },
  })
  expect(store().isLarge).toBe(true)
  expect(usePlayerWay.getState().state).toBe('open')
  expect(share()).toBe(1)
  expect(player.isPlaying).toBe(true)
})

it('goes back when the finger lets go early, and opens with a flick', async () => {
  await listen(1)
  await drag(0, -60)
  expect(store().isLarge).toBe(false)
  expect(isLargeShown()).toBe(false)
  expect(share()).toBe(0)
  await drag(0, -60, 5)
  expect(store().isLarge).toBe(true)
})

it('closes when it is pulled down again, and the picture goes along', async () => {
  await listen(2)
  await fireEvent.press(screen.getByRole('button', { name: 'Show player: Song 1' }))
  await act(() => hearHeight(HEIGHT))
  expect(usePlayerWay.getState()).toMatchObject({ state: 'open', isPulled: false })
  await act(() => pullDown(0.3))
  expect(share()).toBeCloseTo(0.7)
  expect(usePlayerWay.getState()).toMatchObject({ isPulled: true, from: LINE })
  await act(() => pullDown(0))
  expect(usePlayerWay.getState().isPulled).toBe(false)
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }))
  expect(isLargeShown()).toBe(false)
  expect(player.isPlaying).toBe(true)
})

it('goes to the next one and to the one before', async () => {
  await listen(3)
  await drag(-60, 0, 60, 'hold')
  expect(aside()).toBeCloseTo(-60)
  // Both are seen while the finger moves them.
  expect(screen.getByText('Song 2', { includeHiddenElements: true })).toBeTruthy()
  await drag(-60, 0, 60, 'cancel')
  expect(store().at).toBe(0)
  await waitFor(() => expect(aside()).toBeCloseTo(0))

  await drag(-120, 0)
  expect(store().at).toBe(1)
  expect(aside()).toBeCloseTo(-WIDTH)
  expect(screen.getByRole('button', { name: 'Show player: Song 2' })).toBeOnTheScreen()
  await drag(-40, 0, 5)
  expect(store().at).toBe(2)
  await drag(120, 0)
  expect(store().at).toBe(1)
  expect(player.isPlaying).toBe(true)
  expect(store().isLarge).toBe(false)
})

it('gives way a little at the ends, and with one sound only', async () => {
  await listen(1)
  for (const side of [-150, 150]) {
    await drag(side, 0, 5, 'hold')
    expect(aside()).toBeCloseTo(Math.sign(side) * 24)
    await fireEvent(line(), 'responderTerminate', {
      nativeEvent: { pageX: 150 + side, pageY: 720, timestamp: 1100, touches: [] },
    })
    expect(aside()).toBeCloseTo(0)
  }
  await drag(-150, 0, 5)
  expect(store().at).toBe(0)
  expect(player.isPlaying).toBe(true)
  expect(feel).not.toHaveBeenCalled()
})

it('leaves the pause, the place and the sleep timer as they are', async () => {
  await listen(2)
  await act(() => store().setSleep(30))
  await act(async () => player.tell({ seconds: 20, isPlaying: false }))
  await drag(0, -60, 5)
  expect(store()).toMatchObject({ isLarge: true, seconds: 20, isPaused: true, sleep: 30 })
  await act(() => store().showLarge(false))
  await drag(0, -60)
  await drag(-30, 0)
  expect(store()).toMatchObject({ at: 0, seconds: 20, isPaused: true, sleep: 30 })
})

it('follows the mixed order', async () => {
  await listen(4)
  await act(() => store().mix(true))
  const second = store().list![1]!.title
  await drag(-120, 0)
  expect(screen.getByRole('button', { name: `Show player: ${second}` })).toBeOnTheScreen()
})

it('takes no press and no pull down for a swipe', async () => {
  await listen(2)
  expect(await drag(4, -4)).toBe(false)
  expect(await drag(0, 80)).toBe(false)
  expect(store()).toMatchObject({ at: 0, isLarge: false })
})

describe('with motion', () => {
  /** What Android would be asked to move, and how it is told that it has arrived. */
  const goals: { to: number; velocity: number; arrive: () => void }[] = []
  /** Android stops it here when a finger touches it. */
  let stopsAt = 0
  beforeEach(() => {
    goals.length = 0
    useMotionStore.setState({ hasMotion: true })
    jest.spyOn(Animated, 'spring').mockImplementation((_value, config) => {
      const { toValue, velocity } = config as { toValue: number; velocity: number }
      const goal = { to: toValue, velocity, arrive: () => undefined as void }
      const start = (end?: (result: { finished: boolean }) => void) => {
        goal.arrive = () => end?.({ finished: true })
        goals.push(goal)
      }
      return { start, stop: jest.fn(), reset: jest.fn() } as never
    })
    jest
      .spyOn(Animated.Value.prototype, 'stopAnimation')
      .mockImplementation((tell) => tell?.(stopsAt))
  })
  afterEach(() => {
    jest.restoreAllMocks()
    useMotionStore.setState({ hasMotion: null })
  })
  const arrive = () => act(() => goals.at(-1)!.arrive())
  const touch = (pageX: number, pageY: number, timestamp: number) => ({
    nativeEvent: { pageX, pageY, timestamp, touches: [{}] },
  })

  it('goes on as fast as the finger was, to the next one and back', async () => {
    await listen(3)
    // 120 in 100 milliseconds, and the last ones count.
    await drag(-120, 0, 10)
    expect(goals.at(-1)).toMatchObject({ to: -WIDTH, velocity: -1200 })
    expect(store().at).toBe(0)
    await arrive()
    expect(store().at).toBe(1)
    await drag(20, 0, 50)
    expect(goals.at(-1)).toMatchObject({ to: -WIDTH, velocity: 40 })
  })

  it('stops under a finger, and goes along with it', async () => {
    await listen(3)
    await drag(-120, 0, 10)
    stopsAt = -150
    const { props } = line()
    const catches = (props['onStartShouldSetResponderCapture'] as (event: object) => boolean)(
      touch(300, 720, 2000),
    )
    expect(catches).toBe(true)
    // Its first goal means nothing any more.
    await arrive()
    expect(store().at).toBe(0)
    await fireEvent(line(), 'responderGrant', touch(300, 720, 2000))
    await fireEvent(line(), 'responderMove', touch(330, 720, 2050))
    expect(aside()).toBeCloseTo(-120)
    // It was pulled back, so it stays with this one.
    await fireEvent(line(), 'responderMove', touch(420, 720, 2150))
    await fireEvent(line(), 'responderRelease', touch(420, 720, 2400))
    expect(goals.at(-1)).toMatchObject({ to: 0, velocity: 0 })
    await arrive()
    expect(store().at).toBe(0)
  })

  it('goes on to the next one after a short touch', async () => {
    await listen(3)
    await drag(-120, 0, 10)
    stopsAt = -150
    const { props } = line()
    ;(props['onStartShouldSetResponderCapture'] as (event: object) => boolean)(
      touch(300, 720, 2000),
    )
    await fireEvent(line(), 'responderGrant', touch(300, 720, 2000))
    await fireEvent(line(), 'responderRelease', touch(300, 720, 2080))
    expect(goals.at(-1)!.to).toBe(-WIDTH)
    await arrive()
    expect(store().at).toBe(1)
  })

  it('lets a finger catch the large view while it opens', async () => {
    const all = { includeHiddenElements: true }
    await listen(2)
    await act(() => store().showLarge(true))
    await act(() => hearHeight(HEIGHT))
    expect(goals.at(-1)!.to).toBe(1)
    const sheet = () => screen.getAllByLabelText('Listening', all).at(-1)!
    const ask = () =>
      (sheet().props['onStartShouldSetResponderCapture'] as (event: object) => boolean)(
        touch(200, 500, 3000),
      )
    stopsAt = 0.6
    expect(ask()).toBe(true)
    await fireEvent(sheet(), 'responderMove', touch(200, 600, 3100))
    expect(share()).toBeCloseTo(0.4)
    await fireEvent(sheet(), 'responderRelease', touch(200, 600, 3400))
    // It was pulled far enough down.
    expect(store().isLarge).toBe(false)
    expect(goals.at(-1)!.to).toBe(0)
    await arrive()
    expect(isLargeShown()).toBe(false)
    // While nothing moves, a finger means what is under it.
    await act(() => store().showLarge(true))
    await act(() => hearHeight(HEIGHT))
    await arrive()
    expect(usePlayerWay.getState().state).toBe('open')
    expect(ask()).toBe(false)
  })
})
