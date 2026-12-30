import type { SettingsReply, Video } from '@shared/api'
import { FIRST_PRESETS } from '@shared/facts/video/preset'
import { fireEvent, render, screen } from '@testing-library/react-native'

Object.assign(globalThis, {
  grabmux: {
    onDownloadEvent: () => () => undefined,
    onQueueChange: () => () => undefined,
  },
})
// The stores listen to it as soon as they are loaded.
const { useAppStore } = jest.requireActual<typeof import('@shared/ui/app/app-store')>(
  '@shared/ui/app/app-store',
)
const { useVideoStore } = jest.requireActual<typeof import('@shared/ui/video/video-store')>(
  '@shared/ui/video/video-store',
)
const { ChoicePanel } = jest.requireActual<typeof import('@/features/video/choice-panel')>(
  '@/features/video/choice-panel',
)

const quality = (resolution: number) => ({
  ...{ resolution, label: `${resolution}p60`, estimatedBytes: resolution * 1e5 },
})
const video: Video = {
  id: 'kites_00001',
  ...{ title: 'Red kites', channel: null, durationSeconds: 90, thumbnailUrl: null },
  hasPicture: true,
  qualities: [2160, 1080, 720, 480, 360, 240, 144].map(quality),
  ...{ isPartlyProtected: false, heldBack: null },
  chapters: [
    { title: 'Take-off', startSeconds: 0, endSeconds: 45 },
    { title: 'Landing', startSeconds: 45, endSeconds: 90 },
  ],
  compatible: quality(1080),
  ...{ audio: { estimatedBytes: null }, audioM4a: null },
  subtitles: [{ id: 'en', name: 'English', isAutomatic: false }],
}
const Panel = ({ of = video }: { of?: Video }) => (
  <ChoicePanel
    {...{ label: 'Video', video: of, head: null, footer: null }}
    {...{ hasSubtitles: true, hasSeveralParts: true }}
    choices={useVideoStore()}
    onClose={() => undefined}
  />
)
const press = (name: string | RegExp, role: 'button' | 'radio' | 'checkbox' = 'button') =>
  fireEvent.press(screen.getByRole(role, { name }))
const lines = () =>
  screen
    .getAllByRole('button', { name: /^[^:]+: / })
    .map((line) => line.props.accessibilityLabel as string)

beforeEach(() => {
  const settings = {
    presets: FIRST_PRESETS,
    ...{ defaultPreset: null, defaultQuality: { kind: 'best' }, defaultContainer: 'mp4' },
    ...{ subtitleLanguages: [], embedSubtitles: false, subtitleFormat: 'srt' },
  }
  useAppStore.setState({ settings: settings as unknown as SettingsReply })
  useVideoStore.getState().startWith(null, { video })
})

it('shows the qualities as a short list with their sizes', async () => {
  await render(<Panel />)
  expect(screen.getByRole('radio', { name: 'Best, 2160p, 60 fps, 206 MB' })).toBeChecked()
  expect(screen.getByRole('radio', { name: 'Plays anywhere, 1080p MP4, 103 MB' })).toBeOnTheScreen()
  expect(screen.queryByRole('radio', { name: /^144p/ })).toBeNull()
  await press('Show smaller ones')
  await press(/^144p, 60 fps/, 'radio')
  expect(useVideoStore.getState().quality).toEqual({ kind: 'resolution', resolution: 144 })
})

it('keeps everything else behind Options and says there what is chosen', async () => {
  await render(<Panel />)
  await press('Options: No subtitles, whole video')
  expect(lines()).toEqual([
    'Preset: None',
    'Subtitles: None',
    'Only a part: Whole video',
    'Name: Red kites',
    'File type: MP4',
    'Largest file size: Any size',
    'One file for each chapter: Off',
    'Extra files: Nothing',
  ])
  await press('Subtitles: None')
  await press('English', 'checkbox')
  await press('Done')
  await press('Only a part: Whole video')
  await press(/^Landing/, 'checkbox')
  await press('Back')
  await press('Largest file size: Any size')
  await press('Up to 50 MB', 'radio')
  await press('Done')
  await press('Done')
  expect(
    screen.getByRole('button', { name: 'Options: English subtitles, Landing, up to 50 MB' }),
  ).toBeOnTheScreen()
})

it('leaves out what a video does not have, or what only small files do not need', async () => {
  const { rerender } = await render(<Panel of={{ ...video, chapters: [], subtitles: [] }} />)
  await press(/^Options: /)
  expect(screen.getByText('This video has none')).toBeOnTheScreen()
  expect(lines().join()).not.toMatch(/chapter|Subtitles/)
  await rerender(<Panel />)
  await press('Extra files: Nothing')
  await press('Preview picture', 'checkbox')
  await press('Only these files, without the video', 'checkbox')
  await press('Done')
  expect(lines()).toEqual([
    'Preset: Own choices',
    'Subtitles: None',
    'Name: Red kites',
    'Extra files: preview picture',
  ])
})
