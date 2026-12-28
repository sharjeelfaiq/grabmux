import type { Video } from '@shared/api'
import { chosenIn } from '@shared/ui/video/choices'
import { useVideoStore } from '@shared/ui/video/video-store'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { PartPicker } from '@/features/parts/part-picker'
import engine from '../../../modules/grabmux-engine'
import { targetOf } from '../screens'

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
const Picker = (props: { hasSeveral?: boolean; isOnlyWhole?: true; durationSeconds?: number }) => {
  const { hasSeveral = true, ...more } = props
  const choices = useVideoStore()
  return <PartPicker video={{ ...video, ...more }} choices={choices} hasSeveral={hasSeveral} />
}
const partOf = () => chosenIn(useVideoStore.getState(), video).quality.part
const field = (name: string) => screen.getByLabelText(name)

const feel = jest.spyOn(engine, 'feel')
beforeEach(() => {
  feel.mockClear()
  useVideoStore.setState({ quality: { kind: 'best' }, pieces: [], isExact: false })
})

const HIDDEN = { includeHiddenElements: true }
/** The rooms for a finger at both ends of the line, which is 200 wide here. */
const ends = () => screen.getAllByTestId('end', HIDDEN)
const measure = () =>
  fireEvent(ends()[0]!.parent!, 'layout', { nativeEvent: { layout: { width: 200 } } })
const finger = (end: 0 | 1, what: 'Grant' | 'Move' | 'Release', pageX: number) =>
  fireEvent(ends()[end]!, `responder${what}`, { nativeEvent: { pageX, locationX: 24 } })
const times = () => [field('Start').props['value'], field('End').props['value']] as string[]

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

it('drags an end from where it was touched, with the time above it', async () => {
  await render(<Picker />)
  await measure()
  expect(screen.queryByTestId('value', HIDDEN)).toBeNull()
  await finger(1, 'Grant', 190)
  await finger(1, 'Move', 130)
  expect(times()).toEqual(['0:00', '1:10'])
  const value = screen.getByTestId('value', HIDDEN)
  expect(value).toHaveTextContent('1:10')
  // It stands above the middle of the handle, and goes no further than the line does.
  await fireEvent(value, 'layout', { nativeEvent: { layout: { width: 50 } } })
  expect(value).toHaveStyle({ left: 115 })
  await finger(1, 'Move', 189)
  expect(value).toHaveStyle({ left: 150 })
  await finger(1, 'Release', 130)
  expect(screen.queryByTestId('value', HIDDEN)).toBeNull()
})

it('stops where the handles meet and at both ends, and the hand feels it once', async () => {
  await render(<Picker />)
  await measure()
  await finger(0, 'Grant', 10)
  await finger(0, 'Move', 100)
  expect(feel).not.toHaveBeenCalled()
  await finger(0, 'Move', 999)
  await finger(0, 'Move', 1200)
  expect(times()).toEqual(['1:39', '1:40'])
  expect(feel.mock.calls).toEqual([['step']])
  await finger(0, 'Move', -40)
  expect(times()).toEqual(['0:00', '1:40'])
  expect(feel).toHaveBeenCalledTimes(2)
})

it('gives each end its own room for a finger, however close they are', async () => {
  await render(<Picker />)
  await measure()
  await fireEvent.changeText(field('Start'), '0:50')
  await fireEvent.changeText(field('End'), '0:55')
  expect(ends().map(targetOf)).toEqual([
    { width: 48, height: 48 },
    { width: 48, height: 48 },
  ])
  // They stand at 100 and 110, so they part at 105.
  expect(ends()[0]).toHaveStyle({ left: 105 - 48 })
  expect(ends()[1]).toHaveStyle({ left: 105 })
})

it('has nothing to drag in a video of one second, and does not break', async () => {
  await render(<Picker durationSeconds={1} />)
  await measure()
  await finger(1, 'Grant', 190)
  await finger(1, 'Move', 10)
  expect(times()).toEqual(['0:00', '0:01'])
  await finger(1, 'Release', 10)
  expect(screen.queryByRole('alert')).toBeNull()
})
