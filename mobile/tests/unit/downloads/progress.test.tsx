import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Animated } from 'react-native'
import { useMotionStore } from '@/ui/motion'

Object.assign(globalThis, {
  grabmux: {
    onDownloadEvent: () => () => undefined,
    onQueueChange: () => () => undefined,
    getPicture: () => Promise.resolve(null),
  },
})
// The stores listen to it as soon as they are loaded.
const { useDownloadStore } = jest.requireActual<
  typeof import('@shared/ui/downloads/download-store')
>('@shared/ui/downloads/download-store')
const { DownloadingNow } = jest.requireActual<typeof import('@/features/downloads/now')>(
  '@/features/downloads/now',
)

const video = { id: 'kites_00001', title: 'Red kites', durationSeconds: 3, thumbnailUrl: null }
const report = { step: 'video', percent: 40, bytesPerSecond: null, secondsLeft: null }
const run = (change: object | null, isStopping = false) =>
  useDownloadStore.setState({
    download: {
      ...{ status: 'running', jobId: 'job', video, choice: { quality: { kind: 'best' } } },
      ...{ warnings: [], isStopping, progress: change && { ...report, ...change } },
    } as never,
  })

/** Whether the wave moves now. */
let isMoving = false
beforeEach(() => {
  isMoving = false
  jest.spyOn(Animated, 'loop').mockImplementation(
    () =>
      ({
        start: () => void (isMoving = true),
        stop: () => void (isMoving = false),
      }) as Animated.CompositeAnimation,
  )
  useMotionStore.setState({ hasMotion: true })
})
afterEach(() => jest.restoreAllMocks())

const sign = () => screen.queryByTestId('waiting', { includeHiddenElements: true })
const show = (change: object | null, isStopping?: boolean) => act(() => run(change, isStopping))

it('moves the wave only while the download really goes on', async () => {
  run({})
  await render(<DownloadingNow />)
  expect(isMoving).toBe(true)
  const states: [string, object, boolean][] = [
    ['has just begun', { percent: 10 }, false],
    ['is under way', { percent: 11 }, true],
    ['has lost the connection', { retry: { attempt: 1, of: 5 } }, false],
    ['is there again', { percent: 94 }, true],
    ['is nearly done', { percent: 95 }, false],
    ['records a stream', { percent: null, recorded: { seconds: 5, bytes: 5, waits: false } }, true],
    [
      'waits for the stream',
      { percent: null, recorded: { seconds: 5, bytes: 5, waits: true } },
      false,
    ],
  ]
  for (const [state, change, moves] of states) {
    await show(change)
    expect([state, isMoving]).toEqual([state, moves])
  }
  await show({}, true)
  expect(isMoving).toBe(false)
})

it('holds the wave while a question lies above it, and with less motion', async () => {
  run({})
  await render(<DownloadingNow />)
  await fireEvent.press(screen.getByRole('button', { name: 'Cancel: Red kites' }))
  expect(isMoving).toBe(false)
  await fireEvent.press(screen.getByRole('button', { name: 'Keep downloading' }))
  expect(isMoving).toBe(true)
  await act(() => useMotionStore.setState({ hasMotion: false }))
  expect(isMoving).toBe(false)
})

it('holds the sign for waiting too while a question lies above it', async () => {
  const has = (name: string) => screen.queryByTestId(name, { includeHiddenElements: true }) !== null
  run(null)
  await render(<DownloadingNow />)
  expect(has('moves')).toBe(true)
  await fireEvent.press(screen.getByRole('button', { name: 'Cancel: Red kites' }))
  expect(has('still')).toBe(true)
  await fireEvent.press(screen.getByRole('button', { name: 'Keep downloading' }))
  expect(has('moves')).toBe(true)
})

it('shows the sign for waiting until it knows how much is done', async () => {
  const comes = jest.spyOn(Animated, 'timing')
  run(null)
  await render(<DownloadingNow />)
  expect(sign()).toBeTruthy()
  // It is seen only when the wait is longer than a moment.
  expect(comes).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ delay: 200 }))
  expect(screen.getByText('Starting')).toBeOnTheScreen()
  await show({ percent: null })
  expect(sign()).toBeTruthy()
  await show({ percent: 12 })
  expect(sign()).toBeNull()
  expect(screen.getByText('12%')).toBeOnTheScreen()
  // A screen reader hears it once, from the picture.
  expect(screen.getAllByRole('progressbar')).toHaveLength(1)
  expect(screen.getByRole('progressbar')).toHaveAccessibilityValue({ min: 0, max: 100, now: 12 })
})
