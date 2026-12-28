import type { HistoryList } from '@shared/api'
import { useAppStore } from '@shared/ui/app/app-store'
import { WHOLE_HISTORY } from '@shared/ui/saved/history-view'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { players } from '../../native/video'

let items: HistoryList = []
const keepPlace = jest.fn(() => Promise.resolve(null))
const getSavedSubtitles = jest.fn(({ id }: { id: number }) =>
  Promise.resolve(
    id === 3
      ? []
      : [
          { id: 'inside:0', name: id === 1 ? 'English' : 'English, automatic' },
          { id: 'beside:ur', name: 'Urdu' },
        ],
  ),
)
const LINES: Record<string, string> = { 'inside:0': 'Hello', 'beside:ur': 'یہاں سے' }
const getSubtitleLines = jest.fn(({ track }: { track: string }) =>
  Promise.resolve([{ from: 5, to: 10, text: LINES[track]! }]),
)
const setSettings = jest.fn((change: object) =>
  Promise.resolve({ ...useAppStore.getState().settings, ...change }),
)
Object.assign(globalThis, {
  grabmux: {
    onDownloadEvent: () => () => undefined,
    onQueueChange: () => () => undefined,
    onSending: () => () => undefined,
    getPicture: () => Promise.resolve(null),
    getCollections: () => Promise.resolve([]),
    getHistory: () => Promise.resolve(items),
    getFailed: () => Promise.resolve([]),
    getRemembered: () => Promise.resolve([]),
    ...{ keepPlace, getSavedSubtitles, getSubtitleLines, setSettings },
  },
})
// The stores listen to it as soon as they are loaded.
const { useHistoryStore } = jest.requireActual<typeof import('@shared/ui/saved/history-store')>(
  '@shared/ui/saved/history-store',
)
const { useWatchStore } = jest.requireActual<typeof import('@shared/ui/watch/watch-store')>(
  '@shared/ui/watch/watch-store',
)
const { SavedTile } = jest.requireActual<typeof import('@/features/saved/saved-tile')>(
  '@/features/saved/saved-tile',
)
const { WatchPage } = jest.requireActual<typeof import('@/pages/watch-page')>('@/pages/watch-page')

const SCREEN = { width: 400, height: 800 }
const saved = (id: number): HistoryList[number] => ({
  ...{ id, videoId: `kites_${id}`, title: `Kites ${id}`, quality: { kind: 'best' } },
  ...{ file: `content://${id}#${id}.mp4`, finishedAt: 10 - id, durationSeconds: 3600, bytes: 5 },
})
const watch = () => useWatchStore.getState()
const player = () => players.find(({ playing }) => playing) ?? players[0]!
const passTo = (currentTime: number) => act(() => player().send('timeUpdate', { currentTime }))
const said = () => screen.queryByTestId('subtitle')

async function open(id: number) {
  await act(() => watch().open(items.find((one) => one.id === id)!))
  await render(<WatchPage />)
  await fireEvent(screen.root!, 'layout', { nativeEvent: { layout: SCREEN } })
  await waitFor(() => expect(players.length).toBeGreaterThan(0))
  await act(() => players.forEach((one) => one.load(undefined, 3600)))
}
/** The box of the subtitles learns how much room it has. */
const giveRoom = async () => {
  for (const view of screen.container.queryAll((node) => 'onLayout' in node.props)) {
    await fireEvent(view, 'layout', { nativeEvent: { layout: { ...SCREEN, width: 320 } } })
  }
}
const leave = async () => {
  await act(() => useAppStore.getState().openPage('home'))
  await screen.unmount()
}

beforeEach(() => {
  jest.clearAllMocks()
  items = [1, 2, 3].map(saved)
  useHistoryStore.setState({ items, view: WHOLE_HISTORY, problem: null, deleting: null })
  const settings = { showSubtitles: false, watchLanguage: null, subtitleSize: 'normal' }
  useAppStore.setState({ settings: settings as never })
})
afterEach(() => act(() => useAppStore.getState().openPage('home')))

it('shows subtitles once they are switched on, also in the next video', async () => {
  await open(1)
  await giveRoom()
  await passTo(6)
  expect(said()).toBeNull()
  await act(() => watch().change({ areOptionsOpen: true }))
  expect(screen.getByRole('radio', { name: 'Off' })).toBeChecked()
  await fireEvent.press(screen.getByRole('radio', { name: 'Urdu' }))
  await waitFor(() => expect(said()).toHaveTextContent('یہاں سے'))
  await fireEvent.press(screen.getByRole('radio', { name: 'English' }))
  await waitFor(() => expect(said()).toHaveTextContent('Hello'))
  await fireEvent.press(screen.getByRole('radio', { name: 'Large' }))
  expect(setSettings).toHaveBeenLastCalledWith({ subtitleSize: 'large' })
  await waitFor(() => expect(said()).toHaveStyle({ fontSize: 23 }))
  // In time after a jump.
  await passTo(11)
  expect(said()).toBeNull()
  await leave()

  await open(2)
  await giveRoom()
  await passTo(6)
  await waitFor(() => expect(said()).toHaveTextContent('Hello'))
  expect(getSubtitleLines).toHaveBeenLastCalledWith({ id: 2, index: 0, track: 'inside:0' })
})

it('has no line about subtitles for a video without them', async () => {
  await open(3)
  await act(() => watch().change({ areOptionsOpen: true }))
  expect(screen.getByText('Speed')).toBeOnTheScreen()
  expect(screen.queryByText('Subtitles')).toBeNull()
})

it('goes on where a long video was stopped, and says so', async () => {
  await open(1)
  await passTo(2412)
  await act(() => watch().change({ isPaused: true }))
  expect(keepPlace).toHaveBeenLastCalledWith({ id: 1, place: { index: 0, seconds: 2412 } })
  await leave()

  await render(<SavedTile item={items[0]!} />)
  expect(screen.getByRole('button', { name: 'Watch: Kites 1, stopped at 40:12' })).toBeOnTheScreen()
  expect(screen.getByTestId('watched')).toHaveStyle({ width: '67%' })
  await screen.unmount()

  await open(1)
  expect(player().currentTime).toBe(2412)
  expect(screen.getByText('From 40:12')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'From the beginning' }))
  expect(player().currentTime).toBe(0)
  expect(screen.queryByText('From 40:12')).toBeNull()
})
