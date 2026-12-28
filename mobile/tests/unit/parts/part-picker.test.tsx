import type { Video } from '@shared/api'
import { chosenIn } from '@shared/ui/video/choices'
import { useVideoStore } from '@shared/ui/video/video-store'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { PartPicker } from '@/features/parts/part-picker'

// Which times are fine and what a part becomes is tested in desktop/tests/unit/parts/part.test.ts.
const quality = { resolution: 1080, label: '1080p', estimatedBytes: null }
const video: Video = {
  id: 'kites_00001',
  title: 'Red kites',
  channel: null,
  durationSeconds: 100,
  thumbnailUrl: null,
  hasPicture: true,
  qualities: [quality],
  isPartlyProtected: false,
  heldBack: null,
  chapters: [
    { title: 'Take-off', startSeconds: 0, endSeconds: 40 },
    { title: 'Landing', startSeconds: 40, endSeconds: 100 },
  ],
  compatible: quality,
  audio: null,
  audioM4a: null,
  subtitles: [],
}
const Picker = (props: { hasSeveral?: boolean; isOnlyWhole?: true }) => {
  const { hasSeveral = true, ...more } = props
  const choices = useVideoStore()
  return <PartPicker video={{ ...video, ...more }} choices={choices} hasSeveral={hasSeveral} />
}
const partOf = () => chosenIn(useVideoStore.getState(), video).quality.part
const field = (name: string) => screen.getByLabelText(name)

beforeEach(() => useVideoStore.setState({ quality: { kind: 'best' }, pieces: [], isExact: false }))

it('takes typed times, and says when they are wrong', async () => {
  await render(<Picker />)
  await fireEvent.changeText(field('Start'), '0:10')
  await fireEvent.changeText(field('End'), '0:05')
  expect(screen.getByRole('alert')).toHaveTextContent('The end has to come after the start.')
  expect(partOf()).toBeUndefined()
  await fireEvent.changeText(field('End'), '0:25')
  await fireEvent.press(screen.getByRole('switch', { name: 'Cut to the exact second' }))
  expect(partOf()).toEqual({ start: 10, end: 25, isExact: true })
})

it('takes chapters, and several parts in one go', async () => {
  await render(<Picker />)
  await fireEvent.press(screen.getByRole('checkbox', { name: /^Landing/ }))
  expect(partOf()).toEqual({ start: 40, end: null, title: 'Landing' })
  await fireEvent.press(screen.getByRole('button', { name: 'Add another part' }))
  await fireEvent.changeText(field('Start of part 2'), '0:05')
  await fireEvent.changeText(field('End of part 2'), '0:09')
  expect(useVideoStore.getState().pieces).toHaveLength(2)
  await fireEvent.press(screen.getByRole('button', { name: 'Remove part 1' }))
  expect(partOf()).toEqual({ start: 5, end: 9 })
})

it('offers one part for a download in the queue, and no exact cut for sound', async () => {
  useVideoStore.setState({ quality: { kind: 'audio' } })
  await render(<Picker hasSeveral={false} isOnlyWhole />)
  await fireEvent.press(screen.getByRole('checkbox', { name: /^Take-off/ }))
  expect(screen.queryByRole('button', { name: 'Add another part' })).toBeNull()
  expect(screen.queryByRole('switch')).toBeNull()
  expect(screen.getByText(/^This site does not give out single parts/)).toBeOnTheScreen()
})
