import type { Video } from '@shared/api'
import { chosenIn } from '@shared/ui/video/choices'
import { useVideoStore } from '@shared/ui/video/video-store'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { SongForm } from '@/features/files/song-form'

// What the site says about a song is tested in desktop/tests/unit/files/song.test.ts.
const song = { title: 'Red kites', artist: 'Kite Club', album: '' }
const video: Video = {
  ...{ id: 'kites_00001', title: 'Red kites', channel: 'Kite Club', durationSeconds: 100 },
  ...{ thumbnailUrl: null, hasPicture: false, qualities: [], compatible: null, song },
  ...{ isPartlyProtected: false, heldBack: null, chapters: [], subtitles: [] },
  ...{ audio: { estimatedBytes: 5 }, audioM4a: null },
}
const Form = () => <SongForm video={video} choices={useVideoStore()} />
const chosen = () => chosenIn(useVideoStore.getState(), video).quality

it('corrects the title, the artist and the album of a song', async () => {
  useVideoStore.setState({ quality: { kind: 'audio' } })
  await render(<Form />)
  expect(screen.getByLabelText('Artist')).toHaveDisplayValue('Kite Club')
  expect(screen.queryByRole('button', { name: 'Undo changes' })).toBeNull()
  await fireEvent.changeText(screen.getByLabelText('Album'), 'Hills')
  await fireEvent.changeText(screen.getByLabelText('Title'), 'Blue kites')
  const corrected = { title: 'Blue kites', artist: 'Kite Club', album: 'Hills' }
  expect(chosen()).toEqual({ kind: 'audio', song: corrected })
  await fireEvent.press(screen.getByRole('button', { name: 'Undo changes' }))
  expect(screen.getByLabelText('Title')).toHaveDisplayValue('Red kites')
  expect(chosen()).toEqual({ kind: 'audio' })
})
