import type { Video } from '@shared/api'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { startBackend } from '@/backend/start-backend'
import { targetOf } from '../screens'

const options = { version: '1.0.0', isRelease: true, databaseName: 'reading.db' }
globalThis.grabmux = startBackend(options).client
// The stores ask the backend as soon as they are loaded.
const { VideoPanel } =
  jest.requireActual<typeof import('@/pages/video-panel')>('@/pages/video-panel')
const { useAppStore } = jest.requireActual<typeof import('@shared/ui/app/app-store')>(
  '@shared/ui/app/app-store',
)
const { useVideoStore } = jest.requireActual<typeof import('@shared/ui/video/video-store')>(
  '@shared/ui/video/video-store',
)

const LINK = 'https://www.youtube.com/watch?v=kites_00001'
const quality = { resolution: 1080, label: '1080p', estimatedBytes: 1e8 }
const video: Video = {
  id: 'kites_00001',
  ...{ title: 'Red kites', channel: null, durationSeconds: 90, thumbnailUrl: null },
  ...{ hasPicture: true, qualities: [quality], compatible: quality },
  ...{ isPartlyProtected: false, heldBack: null, chapters: [], subtitles: [] },
  ...{ audio: { estimatedBytes: null }, audioM4a: null },
}
type State = ReturnType<typeof useVideoStore.getState>['state']
const show = (state: State) =>
  act(async () => useVideoStore.setState({ link: LINK, parts: [video.id], state }))

const sheet = (name: string) => screen.getByLabelText(name)
const layout = (height: number) => ({
  nativeEvent: { layout: { x: 0, y: 0, width: 390, height } },
})
/** Android says how high the window and the sheet in it are. */
async function measure(name: string, height: number) {
  await fireEvent(sheet(name).parent!, 'layout', layout(844))
  await fireEvent(sheet(name), 'layout', layout(height))
}
const names = (role: 'button' | 'radio') =>
  screen.queryAllByRole(role).map(({ props }) => props['accessibilityLabel'] as string | undefined)

beforeAll(() => useAppStore.getState().loadSettings())
beforeEach(() => show({ status: 'loading' }))

it('says what happens, and can already be closed or saved', async () => {
  await render(<VideoPanel />)
  expect(screen.getByRole('header', { name: "Reading the video's details" })).toBeOnTheScreen()
  expect(screen.getByText('This can take up to half a minute on a phone.')).toBeOnTheScreen()
  expect(screen.getByText(/usual quality from Settings: Plays anywhere/)).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Save now' })).toBeEnabled()
  // A screen reader hears nothing of the places that are still empty.
  expect(names('radio')).toEqual([])
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }))
  expect(useVideoStore.getState().state.status).toBe('empty')
})

it('keeps the places when the answer comes', async () => {
  await render(<VideoPanel />)
  await measure("Reading the video's details", 591)
  const folder = names('button').at(-1)
  expect([names('button')[0], folder]).toEqual(['Close', expect.stringMatching(/^Goes to /)])
  expect(targetOf(screen.getByRole('button', { name: /^Goes to / })).height).toBe(48)
  await show({ status: 'ready', video })
  // 56 of the window stay free above a sheet.
  expect(sheet('Video')).toHaveStyle({ height: '75%' })
  expect(screen.getByRole('header', { name: 'Red kites' })).toBeOnTheScreen()
  expect(names('button')[0]).toBe('Close')
  expect(names('button').at(-1)).toBe(folder)
  expect(screen.getByRole('button', { name: 'Download' })).toBeEnabled()
  expect(names('radio')).toContain('Best, 1080p, 95 MB')
  // A step that the user opens has its own height again.
  await fireEvent.press(screen.getByRole('button', { name: /^Options: / }))
  expect(sheet('Options')).toHaveStyle({ height: undefined })
})

it('keeps the height also for a problem', async () => {
  await render(<VideoPanel />)
  await measure("Reading the video's details", 788)
  await show({ status: 'failed', failure: { kind: 'network', log: null } } as State)
  expect(sheet('Not read')).toHaveStyle({ height: '100%' })
  expect(screen.getByRole('button', { name: 'Close' })).toBeOnTheScreen()
})

it('offers no download while the download engine is updated', async () => {
  await show({ status: 'loading', isUpdating: true })
  await render(<VideoPanel />)
  expect(screen.getByText(/^Grabmux tests the update/)).toBeOnTheScreen()
  expect(screen.queryByRole('button', { name: 'Save now' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Download' })).toBeDisabled()
})
