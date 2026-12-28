import type { Video } from '@shared/api'
import { chosenIn } from '@shared/ui/video/choices'
import { useVideoStore } from '@shared/ui/video/video-store'
import { render, screen } from '@testing-library/react-native'
import { ChoicePanel } from '@/features/video/choice-panel'

const photo: Video = {
  ...{ id: 'instagram:stories/kites/3570766765028588801', title: 'Photo by kites' },
  ...{ channel: 'kites', durationSeconds: null, thumbnailUrl: null, isPhoto: true },
  ...{ hasPicture: true, qualities: [], compatible: null, audio: null, audioM4a: null },
  ...{ isPartlyProtected: false, heldBack: null, chapters: [], subtitles: [] },
}
const size = { resolution: 1080, label: '1080p', estimatedBytes: 100 }
const clip: Video = {
  ...photo,
  id: 'instagram:stories/kites/3570766765028588803',
  isPhoto: undefined,
  qualities: [size],
  compatible: size,
}

const about = {
  label: 'Photo',
  hasSubtitles: false,
  onClose: () => undefined,
  head: null,
  footer: null,
}
const Panel = ({ video }: { video: Video }) => (
  <ChoicePanel {...about} video={video} choices={useVideoStore()} />
)

it('has nothing to choose for a photo of a story', async () => {
  const view = await render(<Panel video={photo} />)
  expect(screen.queryAllByRole('radio')).toHaveLength(0)
  expect(screen.queryByRole('button', { name: /^Options/ })).toBeNull()
  expect(chosenIn(useVideoStore.getState(), photo)).toEqual({ quality: { kind: 'photo' } })
  await view.rerender(<Panel video={clip} />)
  expect(screen.queryAllByRole('radio').length).toBeGreaterThan(0)
  expect(screen.getByRole('button', { name: /^Options/ })).toBeOnTheScreen()
})
