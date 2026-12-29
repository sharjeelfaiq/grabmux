import type { QueueState, RequestInput } from '@shared/api'
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { AccessibilityInfo, Animated, BackHandler, StyleSheet } from 'react-native'
import { useMotionStore } from '@/ui/motion'
import engine from '../../../modules/grabmux-engine'

// Where a held row stands is tested in desktop/tests/unit/queue/order.test.ts, which both apps share. A real
// finger is in scripts/emulator/reorder-tests.mjs. Each row is 60 high here, and 16 lie between two.
jest.mock('@/features/saved/picture-places', () => ({
  ...jest.requireActual<object>('@/features/saved/picture-places'),
  // The list begins at the upper edge of the screen.
  boxOf: (view: unknown) => view && { x: 0, y: 0, width: 300, height: 800 },
}))

type Item = QueueState['items'][number]
let queue: QueueState
let tell: (queue: QueueState) => void
const moveInQueue = jest.fn((move: RequestInput<'queue:move'>) => Promise.resolve(after(move)))
Object.assign(globalThis, {
  grabmux: {
    onDownloadEvent: () => () => undefined,
    onQueueChange: (listen: typeof tell) => ((tell = listen), () => undefined),
    getPicture: () => Promise.resolve(null),
    getHistory: () => Promise.resolve([]),
    moveInQueue,
  },
})
const { NextList } = jest.requireActual<typeof import('@/features/queue/next-list')>(
  '@/features/queue/next-list',
)
const { useQueueStore } = jest.requireActual<typeof import('@shared/ui/queue/queue-store')>(
  '@shared/ui/queue/queue-store',
)
const { useIsDragging } = jest.requireActual<typeof import('@/features/saved/drag-page')>(
  '@/features/saved/drag-page',
)

const feel = jest.spyOn(engine, 'feel')
const item = (
  id: number,
  state: Item['state'] = 'waiting',
  groupId: number | null = null,
): Item => ({
  ...{
    id,
    videoId: `kites_${id}`,
    title: `Kites ${id}`,
    quality: { kind: 'best' },
    state,
    groupId,
  },
  ...{ failure: null, isStarted: false, log: null, jobId: null, missingSubtitles: [] },
  ...{ isHeldBack: false, notes: [] },
})
const queueOf = (...items: Item[]): QueueState => ({
  ...{ items, isRunning: false, hold: null, blocked: [], stop: null },
  groups: [{ id: 9, name: 'Birds', saved: 0 }],
})
/** As the backend does it, for one video without a list. */
function after({ what, to }: RequestInput<'queue:move'>): QueueState {
  const isIt = ({ id }: Item) => 'id' in what && id === what.id
  const others = queue.items.filter((one) => !isIt(one))
  const before = typeof to === 'object' && 'id' in to.before ? to.before.id : null
  const place = to === 'top' ? 0 : others.findIndex(({ id }) => id === before)
  others.splice(place < 0 ? others.length : place, 0, ...queue.items.filter(isIt))
  return (queue = { ...queue, items: others })
}

const App = () => {
  const { queue } = useQueueStore()
  return queue && <NextList queue={queue} />
}
const titles = () => screen.getAllByText(/^Kites \d$/).map((one) => one.props['children'] as string)
/** The view with the place of a row, and in it the one that is held. A video that failed has none. */
function rowOf(title: string) {
  let view = screen.getByText(title).parent
  while (view && !view.props['onLayout']) view = view.parent
  return view
}
const offsetOf = (title: string) => {
  const style = StyleSheet.flatten(rowOf(title)?.props['style'] as object | undefined)
  const { transform } = (style ?? {}) as { transform?: [{ translateY: number }] }
  return transform?.[0].translateY ?? 0
}
const at = (pageY: number, ...others: number[]) => ({
  nativeEvent: { pageY, touches: [pageY, ...others].map((pageY) => ({ pageY })) },
})
const list = () => screen.getByLabelText('Videos in the queue')
const hold = (title: string, y: number) => fireEvent(screen.getByText(title), 'longPress', at(y))
const settle = (ms = 0) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)))

async function show(...items: Item[]) {
  queue = queueOf(...items)
  useQueueStore.setState({ queue })
  await render(<App />)
  await lay()
}
async function lay() {
  const shown = titles().filter((title) => rowOf(title))
  for (const [index, title] of shown.entries()) {
    const layout = { x: 0, y: index * 76, width: 300, height: 60 }
    await fireEvent(rowOf(title)!, 'layout', { nativeEvent: { layout } })
  }
}
beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['queueMicrotask', 'nextTick'] })
  useMotionStore.setState({ hasMotion: false })
  moveInQueue.mockClear()
  feel.mockClear()
})
afterEach(() => jest.useRealTimers())

it('picks a waiting video up, makes room, and puts it where it is let go', async () => {
  const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility')
  await show(item(1), item(2), item(3))
  await hold('Kites 1', 30)
  expect(useIsDragging.getState()).toBe(true)
  expect(within(rowOf('Kites 1')!).getByTestId('lifted')).toBeOnTheScreen()
  await fireEvent(list(), 'touchMove', at(40))
  expect(feel.mock.calls).toEqual([['hold']])
  await fireEvent(list(), 'touchMove', at(80))
  await fireEvent(list(), 'touchMove', at(82))
  // Once for the place that it has passed, however long the finger stays there.
  expect(feel.mock.calls).toEqual([['hold'], ['step']])
  await fireEvent(list(), 'touchMove', at(80))
  expect([1, 2, 3].map((id) => offsetOf(`Kites ${id}`))).toEqual([50, -76, 0])
  await fireEvent(list(), 'touchEnd', at(80))
  await settle()
  expect(moveInQueue).toHaveBeenCalledWith({ what: { id: 1 }, to: { before: { id: 3 } } })
  expect(titles()).toEqual(['Kites 2', 'Kites 1', 'Kites 3'])
  expect([1, 2, 3].map((id) => offsetOf(`Kites ${id}`))).toEqual([0, 0, 0])
  expect(say).toHaveBeenCalledWith('2 of 3')
  expect(screen.queryByTestId('lifted')).toBeNull()
  expect(useIsDragging.getState()).toBe(false)
})

it('puts it back with a second finger, with Back and when nothing has moved', async () => {
  const listen = jest.spyOn(BackHandler, 'addEventListener')
  await show(item(1), item(2), item(3))
  const isBack = () => {
    expect([1, 2, 3].map((id) => offsetOf(`Kites ${id}`))).toEqual([0, 0, 0])
    expect(useIsDragging.getState()).toBe(false)
  }
  await hold('Kites 3', 180)
  await fireEvent(list(), 'touchMove', at(20))
  expect(offsetOf('Kites 3')).toBe(-152)
  await fireEvent(list(), 'touchStart', at(20, 300))
  await settle()
  isBack()

  await hold('Kites 3', 180)
  await fireEvent(list(), 'touchMove', at(20))
  await act(async () => void expect(listen.mock.lastCall![1]({} as never)).toBe(true))
  await settle()
  isBack()

  await hold('Kites 3', 180)
  await fireEvent(list(), 'touchEnd', at(180))
  await settle()
  isBack()
  expect(moveInQueue).not.toHaveBeenCalled()
})

it('keeps hold while another one starts, and lets go of one that has started itself', async () => {
  await show(item(1), item(2), item(3))
  await hold('Kites 3', 180)
  await fireEvent(list(), 'touchMove', at(100))
  await act(() => tell((queue = queueOf(item(1, 'running'), item(2), item(3)))))
  expect(titles()).toEqual(['Kites 2', 'Kites 3'])
  await lay()
  expect(useIsDragging.getState()).toBe(true)
  await fireEvent(list(), 'touchMove', at(10))
  expect([2, 3].map((id) => offsetOf(`Kites ${id}`))).toEqual([76, -76])
  await act(() => tell((queue = queueOf(item(2), item(3, 'failed')))))
  await settle()
  expect(useIsDragging.getState()).toBe(false)
  expect([2, 3].map((id) => offsetOf(`Kites ${id}`))).toEqual([0, 0])
  expect(moveInQueue).not.toHaveBeenCalled()
})

it('picks up nothing that failed, and moves a video of a list inside it', async () => {
  await show(item(1, 'failed'), item(2, 'waiting', 9), item(3, 'waiting', 9), item(4))
  await hold('Kites 1', 30)
  expect(useIsDragging.getState()).toBe(false)
  await fireEvent.press(screen.getByRole('button', { name: 'Show 2 videos' }))
  for (const [index, title] of ['Kites 2', 'Kites 3'].entries()) {
    const layout = { x: 0, y: index * 72, width: 300, height: 60 }
    await fireEvent(rowOf(title)!, 'layout', { nativeEvent: { layout } })
  }
  const inside = screen.getByLabelText('Videos of Birds')
  await hold('Kites 2', 30)
  await fireEvent(inside, 'touchMove', at(900))
  expect([2, 3].map((id) => offsetOf(`Kites ${id}`))).toEqual([72, -72])
  await fireEvent(inside, 'touchEnd', at(900))
  await settle()
  expect(moveInQueue).toHaveBeenCalledWith({ what: { id: 2 }, to: 'end' })
})

it('glides with motion, and is told of the new order once', async () => {
  useMotionStore.setState({ hasMotion: true })
  const spring = jest.spyOn(Animated, 'spring')
  await show(item(1), item(2))
  await hold('Kites 1', 30)
  await fireEvent(list(), 'touchMove', at(120))
  // The page itself draws these, so that the last step and the new order come together.
  const calm = { stiffness: 700, overshootClamping: true, useNativeDriver: false }
  expect(spring.mock.lastCall![1]).toMatchObject({ toValue: -76, velocity: 0, ...calm })
  await fireEvent(list(), 'touchEnd', at(120))
  expect(spring.mock.lastCall![1]).toMatchObject({ toValue: 76, ...calm })
  await settle(1000)
  expect(titles()).toEqual(['Kites 2', 'Kites 1'])
  expect(moveInQueue).toHaveBeenCalledTimes(1)
})

it('goes on as fast as the finger was that let it go', async () => {
  useMotionStore.setState({ hasMotion: true })
  const spring = jest.spyOn(Animated, 'spring')
  await show(item(1), item(2))
  const timed = (y: number, timestamp: number) => ({
    nativeEvent: { pageX: 100, pageY: y, timestamp, touches: [{}] },
  })
  await hold('Kites 1', 30)
  for (const step of [0, 1, 2, 3])
    await fireEvent(list(), 'touchMove', timed(60 + step * 16, step * 20))
  await fireEvent(list(), 'touchEnd', timed(108, 60))
  // 48 in 60 milliseconds.
  expect(spring.mock.lastCall![1]).toMatchObject({ toValue: 76, velocity: 800 })
  await settle(1000)

  // One that has stood still before it went has no speed.
  await hold('Kites 1', 100)
  for (const step of [0, 1, 2, 3])
    await fireEvent(list(), 'touchMove', timed(100 - step * 16, step * 20))
  await fireEvent(list(), 'touchEnd', timed(52, 400))
  expect(spring.mock.lastCall![1]).toMatchObject({ velocity: 0 })
  await settle(1000)
})

it('has the same in the menu', async () => {
  await show(item(1), item(2), item(3))
  await fireEvent.press(screen.getByRole('button', { name: 'More: Kites 3' }))
  await settle(1000)
  expect(screen.getByRole('button', { name: 'To the end: Kites 3' })).toBeDisabled()
  await fireEvent.press(screen.getByRole('button', { name: 'To the top: Kites 3' }))
  await settle()
  expect(moveInQueue).toHaveBeenCalledWith({ what: { id: 3 }, to: 'top' })
  expect(queue.items.map(({ id }) => id)).toEqual([3, 1, 2])
})
