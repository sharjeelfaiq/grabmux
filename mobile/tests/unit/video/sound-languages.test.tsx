import type { Video } from '@shared/api'
import type { QualityChoice } from '@shared/facts/video/quality'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { GeneralQuality } from '@/features/video/general-quality'
import { SoundPicker } from '@/features/video/sound-picker'
import { useVideoStore } from '@shared/ui/video/video-store'
import { chosenIn } from '@shared/ui/video/choices'

// Which streams are taken and what the file says is tested in desktop/tests.
const low = { resolution: 360, label: '360p', estimatedBytes: null }
const video: Video = {
  id: 'kites_00001',
  title: 'Red kites',
  channel: null,
  durationSeconds: 3,
  thumbnailUrl: null,
  hasPicture: true,
  qualities: [low],
  isPartlyProtected: false,
  heldBack: null,
  chapters: [],
  compatible: low,
  audio: null,
  audioM4a: null,
  subtitles: [],
  sounds: [
    { id: 'en', name: 'English', kind: 'original', estimatedBytes: 5_000_000 },
    { id: 'de', name: 'German', kind: 'machine', estimatedBytes: 4_000_000 },
    { id: 'fr', name: 'French', kind: 'dubbed', estimatedBytes: null },
  ],
}

const Picker = () => <SoundPicker video={video} choices={useVideoStore()} />
const chosen = () => chosenIn(useVideoStore.getState()).quality.sounds
const start = (quality: QualityChoice) => useVideoStore.setState({ quality, sounds: [] })

it('starts with the original and adds other languages to the file', async () => {
  start({ kind: 'best' })
  await render(<Picker />)
  expect(screen.getByRole('checkbox', { name: /^English \(original\)/ })).toBeChecked()
  expect(chosen()).toBeUndefined()
  await fireEvent.press(screen.getByRole('checkbox', { name: /^German \(dubbed by machine\)/ }))
  expect(chosen()).toEqual(['en', 'de'])
  await fireEvent.press(screen.getByRole('checkbox', { name: /^English/ }))
  expect(chosen()).toEqual(['de'])
  // Without any, it is the original again.
  await fireEvent.press(screen.getByRole('checkbox', { name: /^German/ }))
  expect(chosen()).toBeUndefined()
})

it('offers one language for a file with only sound', async () => {
  start({ kind: 'audio' })
  await render(<Picker />)
  await fireEvent.press(screen.getByRole('radio', { name: /^German/ }))
  await fireEvent.press(screen.getByRole('radio', { name: /^French \(dubbed\)/ }))
  expect(chosen()).toEqual(['fr'])
  expect(screen.getByText('A file with only sound has one language.')).toBeOnTheScreen()
})

it('offers a language for videos that were not read yet', async () => {
  start({ kind: 'best' })
  const General = () => <GeneralQuality {...useVideoStore()} />
  await render(<General />)
  await fireEvent.press(screen.getByRole('combobox', { name: /^Language of the sound/ }))
  await fireEvent.press(screen.getByText('Hindi sound'))
  expect(chosen()).toEqual(['hi'])
})
