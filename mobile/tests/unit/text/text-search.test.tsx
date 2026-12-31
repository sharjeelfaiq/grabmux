import type { BelowMatch, HistoryList, KeptTextsState, TextMatch } from '@shared/api'
import { act, fireEvent, render, screen } from '@testing-library/react-native'

const english = { id: 'en', name: 'English', isAutomatic: false }
let matches: TextMatch[] = []
const findInTexts = jest.fn<Promise<TextMatch[]>, [{ words: string }]>(() =>
  Promise.resolve(matches),
)
let below: BelowMatch[] = []
const findBelowVideos = jest.fn(() => Promise.resolve(below))
const getWordsBelow = jest.fn(() => Promise.resolve(''))
const getText = jest.fn(() =>
  Promise.resolve({
    status: 'ok',
    text: {
      ...{ title: 'Birds', tracks: [english], track: english },
      paragraphs: [{ seconds: 90, text: 'The red kites are back.' }],
    },
  }),
)
let state: KeptTextsState
const addTexts = jest.fn(() => {
  state = { ...state, adding: { done: 0, all: 41 } }
  return Promise.resolve(state)
})
const stopTexts = jest.fn(() => {
  state = { ...state, adding: null }
  return Promise.resolve(state)
})
const deleteTexts = jest.fn(() => {
  state = { ...state, videos: 0, bytes: 0 }
  return Promise.resolve(state)
})
let settings = { keepTexts: true }
const setSettings = jest.fn((change: object) => {
  settings = { ...settings, ...change }
  return Promise.resolve(settings)
})
Object.assign(globalThis, {
  grabmux: {
    onDownloadEvent: () => () => undefined,
    onQueueChange: () => () => undefined,
    onSending: () => () => undefined,
    getPicture: () => Promise.resolve(null),
    getCollections: () => Promise.resolve([]),
    getKeptTexts: () => Promise.resolve(state),
    stopText: () => Promise.resolve(null),
    ...{ findInTexts, findBelowVideos, getText, getWordsBelow },
    ...{ addTexts, stopTexts, deleteTexts, setSettings },
  },
})
// The stores listen to it as soon as they are loaded.
const { useAppStore } = jest.requireActual<typeof import('@shared/ui/app/app-store')>(
  '@shared/ui/app/app-store',
)
const { useHistoryStore } = jest.requireActual<typeof import('@shared/ui/saved/history-store')>(
  '@shared/ui/saved/history-store',
)
const { useVideoTextStore } = jest.requireActual<typeof import('@shared/ui/text/video-text-store')>(
  '@shared/ui/text/video-text-store',
)
const { useWatchStore } = jest.requireActual<typeof import('@shared/ui/watch/watch-store')>(
  '@shared/ui/watch/watch-store',
)
const { SearchPage } =
  jest.requireActual<typeof import('@/pages/search-page')>('@/pages/search-page')
const { KeptTexts } = jest.requireActual<typeof import('@/features/settings/kept-texts')>(
  '@/features/settings/kept-texts',
)

const saved = (id: number, title: string): HistoryList[number] => ({
  ...{ id, videoId: `video_00000${id}`, title, quality: { kind: 'best' } },
  ...{ file: `content://${id}#${id}.mp4`, finishedAt: id * 1000, durationSeconds: 600 },
  bytes: 1024,
})
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }))
const type = (words: string) => fireEvent.changeText(screen.getByLabelText('Video link'), words)

beforeEach(() => {
  jest.clearAllMocks()
  settings = { keepTexts: true }
  below = []
  state = {
    ...{ videos: 0, bytes: 0, missing: 0, requests: 0, adding: null, problem: null },
    copy: { videos: 0, bytes: 0 },
  }
  useHistoryStore.setState({ items: [saved(1, 'Birds'), saved(2, 'Kites')] })
})
afterEach(() =>
  act(() => {
    useVideoTextStore.getState().close()
    useAppStore.getState().openPage('home')
  }),
)

it('shows the places below the titles, and plays the video a little before', async () => {
  const at = { index: 0, seconds: 90 }
  matches = [
    {
      ...{ id: 1, isAutomatic: true, more: 2 },
      places: [
        { id: 1, seconds: 90, at, text: 'The red kites are back.' },
        { id: 1, seconds: 3700, at: null, text: 'Kites again' },
      ],
    },
  ]
  await render(<SearchPage />)
  await type('kites')
  expect(await screen.findByText('In the text')).toBeOnTheScreen()
  expect(findInTexts).toHaveBeenCalledWith({ words: 'kites' })
  expect(screen.getByLabelText('Watch: Kites')).toBeOnTheScreen()
  expect(screen.getByText('Automatic captions')).toBeOnTheScreen()
  // Only what was searched for is bold.
  expect(screen.getByText('kites', { exact: true })).toBeOnTheScreen()
  await press('Open at 1:30: The red kites are back.')
  expect(useWatchStore.getState()).toMatchObject({ goTo: { seconds: 87 }, last: 1 })

  // Nobody knows where this is in the file, so its text opens.
  await act(() => useAppStore.getState().openPage('home'))
  await press('Open at 1:01:40: Kites again')
  expect(useVideoTextStore.getState()).toMatchObject({ words: 'kites', shown: { title: 'Birds' } })
  await act(() => useVideoTextStore.getState().close())
  await press('2 more places in Birds')
  expect(useVideoTextStore.getState().words).toBe('kites')
})

it('shows the videos with the words below them last, and opens those', async () => {
  matches = []
  below = [{ id: 1, text: 'آج دو کپ آٹا اور خمیر' }]
  await render(<SearchPage />)
  await type('آٹا')
  expect(await screen.findByText('In the words below it')).toBeOnTheScreen()
  expect(screen.queryByText('In the text')).toBeNull()
  expect(screen.getByText('آٹا', { exact: true })).toBeOnTheScreen()
  await press('Read: آج دو کپ آٹا اور خمیر')
  expect(useVideoTextStore.getState()).toMatchObject({ words: 'آٹا', shown: { title: 'Birds' } })
})

it('asks only once somebody stops typing, and not for one letter', async () => {
  matches = []
  await render(<SearchPage />)
  for (const words of ['r', 're', 'red']) await type(words)
  await act(() => new Promise((done) => setTimeout(done, 300)))
  expect(findInTexts.mock.calls).toEqual([[{ words: 'red' }]])
  await type('k')
  await act(() => new Promise((done) => setTimeout(done, 300)))
  expect(findInTexts).toHaveBeenCalledTimes(1)
  expect(screen.queryByText('In the text')).toBeNull()
})

it('says how much is kept, adds older texts, and offers to delete them', async () => {
  state = { ...state, videos: 312, bytes: 8 * 1024 ** 2, missing: 41, requests: 82 }
  const Line = () => {
    const { settings } = useAppStore()
    return settings && <KeptTexts settings={settings} />
  }
  await act(() => useAppStore.setState({ settings: settings as never }))
  await render(<Line />)
  await fireEvent.press(await screen.findByText('On, 312 videos, 8.0 MB'))
  expect(screen.getByText(/asks the sites up to 82 times/)).toBeOnTheScreen()
  await press('Add the text of 41 videos')
  expect(await screen.findByText('0 of 41 videos done')).toBeOnTheScreen()
  await press('Stop')
  expect(stopTexts).toHaveBeenCalledTimes(1)
  await fireEvent.press(screen.getByRole('switch', { name: 'Keep the text of saved videos' }))
  expect(setSettings).toHaveBeenCalledWith({ keepTexts: false })
  expect(await screen.findByText(/The texts of 312 videos are still here/)).toBeOnTheScreen()
  await press('Delete the texts')
  expect(deleteTexts).toHaveBeenCalledTimes(1)
  expect(screen.queryByText(/are still here/)).toBeNull()
})
