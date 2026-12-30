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
const run = (change: object | null) =>
  useDownloadStore.setState({
    download: {
      ...{ status: 'running', jobId: 'job', video, choice: { quality: { kind: 'best' } } },
      ...{ warnings: [], isStopping: false, progress: change && { ...report, ...change } },
    } as never,
  })

beforeEach(() => useMotionStore.setState({ hasMotion: true }))
afterEach(() => jest.restoreAllMocks())

const sign = () => screen.queryByTestId('waiting', { includeHiddenElements: true })
const show = (change: object | null) => act(() => run(change))

it('lets nothing move by itself once it knows how much is done', async () => {
  // On a phone without a graphics chip, a wave in the line made downloads slower.
  const goesOn = jest.spyOn(Animated, 'loop')
  run({})
  await render(<DownloadingNow />)
  await show({ percent: 41 })
  await show({ percent: null, recorded: { seconds: 5, bytes: 5, waits: false } })
  expect(sign()).toBeNull()
  expect(goesOn).not.toHaveBeenCalled()
})

it('holds the sign for waiting while a question lies above it', async () => {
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
