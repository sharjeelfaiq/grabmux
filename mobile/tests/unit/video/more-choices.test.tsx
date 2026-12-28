import type { Video } from '@shared/api'
import type { Version } from '@shared/facts/video/picture'
import { chosenIn } from '@shared/ui/video/choices'
import { useVideoStore } from '@shared/ui/video/video-store'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { TypePicker } from '@/features/video/type-picker'

// What each choice means for a download is tested in shared/tests and desktop/tests.
const version = (id: string, resolution: number, more: Partial<Version>): Version => ({
  ...{ id, resolution, codec: 'vp9', fps: 30, isHdr: false, estimatedBytes: null, fits: [] },
  ...more,
})
const versions = [
  version('337', 2160, { fps: 60, isHdr: true, fits: ['webm'] }),
  version('313', 2160, { fits: ['webm'] }),
  version('137', 1080, { codec: 'h264', fits: ['mov'] }),
]
const quality = { resolution: 2160, label: '2160p', estimatedBytes: null }
const video: Video = {
  id: 'kites_00001',
  title: 'Red kites',
  channel: null,
  durationSeconds: 3,
  thumbnailUrl: null,
  hasPicture: true,
  qualities: [quality],
  versions,
  isPartlyProtected: false,
  heldBack: null,
  chapters: [],
  compatible: quality,
  audio: null,
  audioM4a: null,
  subtitles: [],
}

const Step = () => <TypePicker video={video} choices={useVideoStore()} />
const chosen = () => chosenIn(useVideoStore.getState()).quality
beforeEach(async () => {
  useVideoStore.setState({ quality: { kind: 'best' }, container: 'mp4', picture: {} })
  await render(<Step />)
})
const press = async (role: 'checkbox' | 'radio' | 'button' | 'combobox', name: string | RegExp) =>
  void (await fireEvent.press(screen.getByRole(role, { name })))

it('follows the wishes for the picture and says what is saved', async () => {
  expect(screen.getByText(/^Saves 2160p, VP9, 60 fps, HDR/)).toBeOnTheScreen()
  await press('checkbox', 'No HDR')
  expect(screen.getByText(/^Saves 2160p, VP9, 30 fps/)).toBeOnTheScreen()
  await press('combobox', /^Type of the picture/)
  await fireEvent.press(screen.getByText('H.264'))
  expect(screen.getByText(/^Saves 1080p, H.264, 30 fps/)).toBeOnTheScreen()
  expect(chosen()).toEqual({
    ...{ kind: 'best', container: 'mp4' },
    picture: { noHdr: true, codec: 'h264' },
  })
})

it('offers WebM only for a picture that fits', async () => {
  await press('radio', 'WebM')
  expect(screen.queryByRole('radio', { name: 'MOV' })).toBeNull()
  await press('button', 'Show all versions')
  await press('radio', /^1080p, H.264/)
  expect(screen.getByText(/^WebM cannot hold this picture/)).toBeOnTheScreen()
  expect(chosen()).toEqual({
    ...{ kind: 'resolution', resolution: 1080, container: 'webm' },
    picture: { version: '137' },
  })
})
