import type { SettingsReply, Video } from '@shared/api'
import { FIRST_PRESETS } from '@shared/facts/video/preset'
import { fireEvent, render, screen } from '@testing-library/react-native'

const setSettings = jest.fn((change: object) =>
  Promise.resolve({ ...useAppStore.getState().settings, ...change } as SettingsReply),
)
const addLinksToQueue = jest.fn(() => new Promise(() => undefined))
Object.assign(globalThis, {
  grabmux: {
    onDownloadEvent: () => () => undefined,
    onQueueChange: () => () => undefined,
    getPicture: () => Promise.resolve(null),
    ...{ setSettings, addLinksToQueue },
  },
})
// The stores listen to it as soon as they are loaded.
const { useAppStore } = jest.requireActual<typeof import('@shared/ui/app/app-store')>(
  '@shared/ui/app/app-store',
)
const { useVideoStore } = jest.requireActual<typeof import('@shared/ui/video/video-store')>(
  '@shared/ui/video/video-store',
)
const { chosenIn } = jest.requireActual<typeof import('@shared/ui/video/choices')>(
  '@shared/ui/video/choices',
)
const { ChoicePanel } = jest.requireActual<typeof import('@/features/video/choice-panel')>(
  '@/features/video/choice-panel',
)
const { AddLinksButton, SeveralLinks } = jest.requireActual<
  typeof import('@/features/sites/several-links')
>('@/features/sites/several-links')
const { PresetPanel, PresetsLine } = jest.requireActual<
  typeof import('@/features/settings/preset-settings')
>('@/features/settings/preset-settings')

// What a preset means for each kind of video is tested in desktop/tests/unit/video/presets.test.ts.
const quality = { resolution: 1080, label: '1080p', estimatedBytes: null }
const video: Video = {
  id: 'kites_00001',
  ...{ title: 'Red kites', channel: null, durationSeconds: 3, thumbnailUrl: null },
  hasPicture: true,
  qualities: [quality],
  ...{ isPartlyProtected: false, heldBack: null, chapters: [] },
  compatible: quality,
  audio: { estimatedBytes: null },
  audioM4a: { estimatedBytes: null },
  subtitles: [],
}
const lessons = {
  ...{ id: 'own', name: 'Lessons' },
  quality: { kind: 'best' as const, split: {} },
}
const start = {
  presets: [...FIRST_PRESETS, lessons],
  ...{ defaultPreset: null, defaultQuality: { kind: 'compatible' }, defaultContainer: 'mp4' },
  ...{ subtitleLanguages: [], embedSubtitles: false, subtitleFormat: 'srt' },
} as unknown as SettingsReply
const names = () => useAppStore.getState().settings!.presets.map(({ name }) => name)
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const press = (name: string | RegExp) => fireEvent.press(button(name))
const preset = (name: string) => screen.getByRole('radio', { name })
const choose = (name: string) => fireEvent.press(preset(name))
async function openPresets() {
  await press(/^Options: /)
  await press(/^Preset: /)
}

beforeEach(() => {
  useAppStore.setState({ settings: start })
  useVideoStore.getState().startWith(null, { video })
})

const Choosing = () => (
  <ChoicePanel
    {...{ label: 'Video', video, hasSubtitles: true, head: null, footer: null }}
    choices={useVideoStore()}
    onClose={() => undefined}
  />
)
const chosen = () => chosenIn(useVideoStore.getState(), video).quality

it('uses a preset with one press, says what a video lacks, and goes back', async () => {
  await render(<Choosing />)
  await openPresets()
  expect(preset('None')).toBeChecked()
  await choose('Music')
  expect(preset('Music')).toBeChecked()
  expect(chosen()).toEqual({ kind: 'audio', format: 'mp3', level: 'high' })
  await choose('Lessons')
  expect(preset('Music')).not.toBeChecked()
  expect(screen.getByText(/^This video has no chapters/)).toBeOnTheScreen()
  await choose('None')
  expect(chosen()).toEqual({ kind: 'compatible' })
  expect(screen.queryByText(/^This video has no chapters/)).toBeNull()
})

it('saves the choices under a name', async () => {
  await render(<Choosing />)
  await openPresets()
  await choose('Music')
  await press('Done')
  await press('Preset: Music')
  await press('Done')
  await press('Done')
  await fireEvent.press(screen.getByRole('radio', { name: /^Small/ }))
  await press(/^Options: /)
  await press('Preset: Own choices')
  await press('Save as preset')
  const field = screen.getByLabelText('Name of the preset')
  expect(field).toHaveDisplayValue('Music')
  expect(screen.getByText('These choices replace those of Music.')).toBeOnTheScreen()
  await fireEvent.changeText(field, 'For the car')
  await press('Save preset')
  expect(await screen.findByRole('radio', { name: 'For the car' })).toBeChecked()
  expect(useAppStore.getState().settings!.presets.at(-1)).toMatchObject({
    name: 'For the car',
    quality: { kind: 'audio', format: 'mp3', level: 'small' },
  })
})

it('uses a preset for several links', async () => {
  const links = ['https://youtu.be/kites_00001', 'https://youtu.be/kites_00002']
  const Several = () => (
    <>
      <SeveralLinks found={{ links, refused: [], leftOut: 0 }} />
      <AddLinksButton found={{ links }} preset={useVideoStore(({ preset }) => preset)} />
    </>
  )
  await render(<Several />)
  expect(
    screen.getByText(/^Saved with your defaults from Settings: Plays anywhere/),
  ).toBeOnTheScreen()
  await press('Small file')
  expect(screen.getByText(/^Saved with this preset: Small file, 480p \(MP4\)/)).toBeOnTheScreen()
  await press('Add 2 videos to queue')
  expect(addLinksToQueue).toHaveBeenCalledWith({ links, preset: 'small' })
})

it('renames and deletes them in Settings', async () => {
  await render(
    <>
      <PresetsLine />
      <PresetPanel />
    </>,
  )
  await press('Presets: 4')
  await press('Change: Lessons')
  await fireEvent.changeText(screen.getByLabelText('Name of the preset'), 'Music')
  await press('Save preset')
  expect(await screen.findByText('Another preset has this name.')).toBeOnTheScreen()
  await fireEvent.changeText(screen.getByLabelText('Name of the preset'), 'School')
  await press('Save preset')
  expect(await screen.findByRole('button', { name: 'Change: School' })).toBeOnTheScreen()
  await press('Change: Best video')
  await press('Delete preset')
  expect(await screen.findByRole('button', { name: 'Bring back the first ones' })).toBeOnTheScreen()
  expect(names()).toEqual(['Music', 'Small file', 'School'])
})
