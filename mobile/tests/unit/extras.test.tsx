import type { Video } from '@shared/api'
import { chosenIn } from '@shared/ui/choices'
import { useVideoStore } from '@shared/ui/video-store'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { OnlyExtras } from '@/components/extra-picker'
import { MoreChoices } from '@/components/more-choices'

// How the files are saved is tested in desktop/tests/engine/extra-files.test.ts and tests/device/extras.ts.
const quality = { resolution: 1080, label: '1080p', estimatedBytes: null }
const video: Video = {
  ...{ id: 'kites_00001', title: 'Red kites', channel: null, durationSeconds: 100 },
  ...{ thumbnailUrl: null, hasPicture: true, qualities: [quality], compatible: quality },
  ...{ isPartlyProtected: false, heldBack: null, chapters: [], subtitles: [] },
  ...{ audio: null, audioM4a: null },
}
const Step = () => <MoreChoices video={video} choices={useVideoStore()} />
const Alone = () => <OnlyExtras video={video} choices={useVideoStore()} />
const press = (role: 'checkbox' | 'button', name: string) =>
  fireEvent.press(screen.getByRole(role, { name }))
const chosen = () => chosenIn(useVideoStore.getState(), video).quality

it('saves the preview picture beside the video, or without it', async () => {
  await render(<Step />)
  expect(screen.queryByRole('checkbox', { name: 'Only these files, without the video' })).toBeNull()
  await press('checkbox', 'Preview picture')
  expect(chosen()).toMatchObject({ kind: 'best', extras: ['picture'] })
  expect(screen.getByText('File type')).toBeOnTheScreen()
  await press('checkbox', 'Only these files, without the video')
  expect(chosen()).toEqual({ kind: 'files', extras: ['picture'] })
  expect(screen.queryByText('File type')).toBeNull()
})

it('brings the video back with one button', async () => {
  useVideoStore.setState({ extras: ['picture'], isWithoutVideo: true })
  await render(<Alone />)
  expect(
    screen.getByText('Grabmux saves only the preview picture, without the video.'),
  ).toBeOnTheScreen()
  await press('button', 'Save the video too')
  expect(chosen()).toMatchObject({ kind: 'best', extras: ['picture'] })
})

it('saves only the subtitles of the video', async () => {
  const subtitles = [{ id: 'en', name: 'English', isAutomatic: false }]
  const spoken = { ...video, subtitles }
  const Spoken = () => <MoreChoices video={spoken} choices={useVideoStore()} />
  useVideoStore.setState({ extras: [], languages: [], isWithoutVideo: false })
  await render(<Spoken />)
  await press('checkbox', 'Subtitles')
  await press('checkbox', 'Only these files, without the video')
  expect(chosenIn(useVideoStore.getState(), spoken)).toEqual({
    quality: { kind: 'files', hasSubtitles: true },
    subtitles: { languages: ['en'], embed: false, format: 'srt' },
  })
})

it('explains that a video has no subtitles before anything starts', async () => {
  useVideoStore.setState({ extras: [], languages: [], isWithoutVideo: true })
  await render(<Alone />)
  expect(screen.getByText(/^This video has no subtitles/)).toBeOnTheScreen()
})

it('writes the link into the text, because phones have no files that open a page', async () => {
  useVideoStore.setState({ extras: [], languages: [], isWithoutVideo: false })
  await render(<Step />)
  expect(screen.queryByRole('checkbox', { name: 'Link to the page' })).toBeNull()
  await press('checkbox', 'Description and link')
  await press('checkbox', 'Details file')
  expect(chosen()).toMatchObject({ kind: 'best', extras: ['description', 'details'] })
})
