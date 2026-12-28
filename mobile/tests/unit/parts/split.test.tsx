import type { HistoryList, Video } from '@shared/api'
import { chosenIn } from '@shared/ui/video/choices'
import { useVideoStore } from '@shared/ui/video/video-store'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { SplitPicker } from '@/features/parts/split-picker'

// How a video is split is tested in desktop/tests/engine/split.test.ts, and the choice in desktop/tests/unit.
const quality = { resolution: 1080, label: '1080p', estimatedBytes: null }
const video: Video = {
  ...{ id: 'kites_00001', title: 'Red kites', channel: null, durationSeconds: 100 },
  ...{ thumbnailUrl: null, hasPicture: true, qualities: [quality], compatible: quality },
  ...{ isPartlyProtected: false, heldBack: null, subtitles: [], audio: null, audioM4a: null },
  chapters: [
    { title: 'Take-off', startSeconds: 0, endSeconds: 40 },
    { title: 'Landing', startSeconds: 40, endSeconds: 100 },
  ],
}
const Step = ({ of = video }: { of?: Video }) => (
  <SplitPicker video={of} choices={useVideoStore()} />
)
const press = (role: 'switch' | 'checkbox' | 'button', name: string | RegExp) =>
  fireEvent.press(screen.getByRole(role, { name }))

it('offers one file for each chapter, also for sound', async () => {
  useVideoStore.setState({ quality: { kind: 'audio' } })
  await render(<Step />)
  expect(screen.queryByText('File type')).toBeNull()
  await press('switch', 'One file for each chapter')
  expect(screen.getByText('Saves 2 files.')).toBeOnTheScreen()
  await press('checkbox', /^Take-off/)
  await press('checkbox', 'Keep the whole video too')
  const { split } = chosenIn(useVideoStore.getState(), video).quality
  expect(split).toEqual({ without: [0], keepsWhole: true })
  await press('checkbox', /^Landing/)
  expect(screen.getByRole('alert')).toHaveTextContent('Choose at least one chapter.')
})

it('shows nothing of it for a video without chapters', async () => {
  await render(<Step of={{ ...video, chapters: [] }} />)
  expect(screen.queryByRole('switch')).toBeNull()
})

it('opens each file of the group in the history', async () => {
  const files = [
    { title: 'Take-off', file: 'content://a#01.mp4', bytes: null },
    { title: 'Landing', file: 'content://b#02.mp4', bytes: 5 },
  ]
  const item: HistoryList[number] & { files: typeof files } = {
    ...{ id: 1, videoId: video.id, title: video.title, quality: { kind: 'best', split: {} } },
    ...{ file: files[0]!.file, finishedAt: 0, durationSeconds: 100, bytes: 5, files },
  }
  Object.assign(globalThis, {
    grabmux: { onDownloadEvent: () => undefined, onQueueChange: () => undefined },
  })
  // This store listens to the backend from its first moment on.
  const { useHistoryStore } = jest.requireActual<typeof import('@shared/ui/saved/history-store')>(
    '@shared/ui/saved/history-store',
  )
  const { SavedFiles } = jest.requireActual<typeof import('@/features/saved/saved-files')>(
    '@/features/saved/saved-files',
  )
  const open = jest.fn(() => Promise.resolve())
  useHistoryStore.setState({ open })
  await render(<SavedFiles item={item} />)
  await press('button', 'Show files: Red kites')
  expect(screen.getByText('This file was moved, renamed or deleted.')).toBeOnTheScreen()
  expect(screen.queryByRole('button', { name: 'Open file: Take-off' })).toBeNull()
  await press('button', 'Open file: Landing')
  expect(open).toHaveBeenCalledWith(item, 'open', 1)
})
