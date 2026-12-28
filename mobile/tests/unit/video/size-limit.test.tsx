import type { Video } from '@shared/api'
import type { Version } from '@shared/facts/video/picture'
import { chosenIn } from '@shared/ui/video/choices'
import { useVideoStore } from '@shared/ui/video/video-store'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { GeneralQuality } from '@/features/video/general-quality'
import { LimitPicker } from '@/features/video/size-limit'

// Which version is saved for which size is tested in shared/tests and desktop/tests.
const version = (id: string, resolution: number, mb: number | null): Version => ({
  ...{ id, resolution, codec: 'h264', fps: 30, isHdr: false, fits: [] },
  estimatedBytes: mb === null ? null : mb * 1_000_000,
})
const quality = { resolution: 1080, label: '1080p', estimatedBytes: null }
const video: Video = {
  id: 'kites_00001',
  title: 'Red kites',
  channel: null,
  durationSeconds: 3,
  thumbnailUrl: null,
  hasPicture: true,
  qualities: [quality],
  isPartlyProtected: false,
  heldBack: null,
  chapters: [],
  compatible: quality,
  audio: null,
  audioM4a: null,
  subtitles: [],
}
const known = [version('137', 1080, 60), version('136', 720, 30)]

const More = ({ versions }: { versions: Version[] }) => (
  <LimitPicker video={{ ...video, versions }} choices={useVideoStore()} />
)
const chosen = () => chosenIn(useVideoStore.getState()).quality
beforeEach(() =>
  useVideoStore.setState({
    ...{ quality: { kind: 'best' }, container: 'mp4' },
    ...{ picture: {}, maxMb: null },
  }),
)
const choose = (name: string) => fireEvent.press(screen.getByRole('radio', { name }))

it('shows the version that fits', async () => {
  await render(<More versions={known} />)
  await choose('Up to 50 MB')
  expect(screen.getByText(/^Saves 720p/)).toBeOnTheScreen()
  expect(chosen()).toEqual({ kind: 'best', container: 'mp4', maxMb: 50 })
})

it('offers the smallest one when none fits an own size', async () => {
  await render(<More versions={known} />)
  await choose('Another size')
  const field = screen.getByLabelText('Largest file size in MB')
  await fireEvent.changeText(field, 'much')
  expect(screen.getByText(/^Write a whole number/)).toBeOnTheScreen()
  await fireEvent.changeText(field, '8')
  expect(screen.getByText(/^No version of this video fits into 8 MB/)).toBeOnTheScreen()
  expect(screen.getByText(/^Saves 720p/)).toBeOnTheScreen()
})

it('promises nothing without sizes', async () => {
  await render(<More versions={[version('1', 720, null)]} />)
  await choose('Up to 16 MB')
  expect(screen.getByText(/cannot promise that it stays under 16 MB/)).toBeOnTheScreen()
})

it('can be chosen for lists and the queue, but not for sound', async () => {
  const General = () => <GeneralQuality {...useVideoStore()} />
  const { rerender } = await render(<General />)
  await fireEvent.press(screen.getByRole('combobox', { name: /^Largest file size/ }))
  await fireEvent.press(screen.getByText('Up to 25 MB'))
  expect(chosen()).toMatchObject({ maxMb: 25 })
  useVideoStore.setState({ quality: { kind: 'audio' } })
  await rerender(<General />)
  expect(screen.queryByRole('combobox', { name: /^Largest file size/ })).toBeNull()
  expect(chosen()).toEqual({ kind: 'audio' })
})
