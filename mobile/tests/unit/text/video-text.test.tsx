import type { HistoryList, VideoTextReply } from '@shared/api'
import { useAppStore } from '@shared/ui/app/app-store'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'

const english = { id: 'en', name: 'English', isAutomatic: false }
const spoken = { id: 'en-orig', name: 'English', isAutomatic: true }
const PARAGRAPHS = [
  { seconds: 0.5, text: 'The red kites are back.' },
  { seconds: 90, text: 'A kite needs wind.' },
]
const ok = (track = english, paragraphs = PARAGRAPHS): VideoTextReply => ({
  status: 'ok',
  text: { title: 'Kites', tracks: [english, spoken], track, paragraphs },
})
const getText = jest.fn<Promise<VideoTextReply>, [{ language?: string }]>()
const getWordsBelow = jest.fn(() => Promise.resolve(''))
const openLinkBelow = jest.fn<Promise<string | null>, [{ address: string }]>()
const copyText = jest.fn(() => Promise.resolve('done'))
const saveText = jest.fn(() => Promise.resolve('closed'))
const stopText = jest.fn(() => Promise.resolve(null))
Object.assign(globalThis, {
  grabmux: {
    onDownloadEvent: () => () => undefined,
    onQueueChange: () => () => undefined,
    getCollections: () => Promise.resolve([]),
    ...{ getText, getWordsBelow, openLinkBelow, copyText, saveText, stopText },
  },
})
// The stores listen to it as soon as they are loaded.
const { useHistoryStore } = jest.requireActual<typeof import('@shared/ui/saved/history-store')>(
  '@shared/ui/saved/history-store',
)
const { useWatchStore } = jest.requireActual<typeof import('@shared/ui/watch/watch-store')>(
  '@shared/ui/watch/watch-store',
)
const { showTextOf, useVideoTextStore } = jest.requireActual<
  typeof import('@shared/ui/text/video-text-store')
>('@shared/ui/text/video-text-store')
const { SavedText } = jest.requireActual<typeof import('@/features/text/video-text')>(
  '@/features/text/video-text',
)

const item: HistoryList[number] = {
  ...{ id: 1, videoId: 'kites_00001', title: 'Kites', quality: { kind: 'best' } },
  ...{ file: 'content://1#1.mp4', finishedAt: 1, durationSeconds: 100, bytes: 5 },
}
const button = (name: string) => screen.getByRole('button', { name })
const press = (name: string) => fireEvent.press(button(name))
const type = (words: string) =>
  fireEvent.changeText(screen.getByLabelText('Search the text'), words)

async function open(one = item) {
  useHistoryStore.setState({ items: [one] })
  await render(<SavedText />)
  await act(() => showTextOf(one))
}
beforeEach(() => {
  jest.clearAllMocks()
  getWordsBelow.mockResolvedValue('')
  getText.mockImplementation(({ language }) =>
    Promise.resolve(language === 'en-orig' ? ok(spoken, [{ seconds: 0, text: 'hello' }]) : ok()),
  )
})
afterEach(() =>
  act(() => {
    useVideoTextStore.getState().close()
    useAppStore.getState().openPage('home')
  }),
)

it('shows the text, finds words, and copies what is shown', async () => {
  await open()
  await screen.findByText('The red kites are back.')
  expect(screen.getByText('A kite needs wind.')).toBeOnTheScreen()
  await press('Save as text file')
  expect(saveText).toHaveBeenLastCalledWith({ videoId: 'kites_00001', language: 'en', words: '' })
  await type('wind')
  expect(screen.queryByText('The red kites are back.')).toBeNull()
  expect(screen.getByText('1 place with these words')).toBeOnTheScreen()
  await press('Copy 1 place')
  expect(copyText).toHaveBeenLastCalledWith({
    ...{ videoId: 'kites_00001', language: 'en', words: 'wind' },
  })
  expect(await screen.findByText('Copied')).toBeOnTheScreen()
  await type('owl')
  expect(button('Copy 0 places')).toBeDisabled()
})

it('changes the language, and marks automatic captions', async () => {
  await open()
  await screen.findByText('The red kites are back.')
  await fireEvent.press(screen.getByRole('combobox', { name: 'Language: English' }))
  await fireEvent.press(screen.getByRole('radio', { name: 'English (automatic)' }))
  await screen.findByText('hello')
  expect(getText).toHaveBeenLastCalledWith({ videoId: 'kites_00001', language: 'en-orig' })
  expect(screen.getByText(/speech recognition/)).toBeOnTheScreen()
})

it('plays the video from a time', async () => {
  await open()
  await fireEvent.press(await screen.findByRole('button', { name: 'Watch from 1:30' }))
  expect(useVideoTextStore.getState().shown).toBeNull()
  expect(stopText).toHaveBeenCalled()
  expect(useAppStore.getState().page).toBe('watch')
  expect(useWatchStore.getState().goTo).toEqual({ seconds: 90 })
  // Also when it is being watched already.
  await act(() => showTextOf(item))
  await fireEvent.press(await screen.findByRole('button', { name: 'Watch from 0:00' }))
  expect(useWatchStore.getState()).toMatchObject({ goTo: { seconds: 0.5 }, isPaused: false })
})

it('offers no times to press for a part of a video', async () => {
  const part = { start: 10, end: 20 }
  await open({ ...item, quality: { kind: 'best', part } })
  await screen.findByText('0:00')
  expect(screen.queryByRole('button', { name: /^Watch from/ })).toBeNull()
})

it('says why there is no text', async () => {
  getText.mockResolvedValue({ status: 'none' })
  await open()
  await screen.findByText('This video has no subtitles, so there is no text to read.')
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
  getText.mockResolvedValue({ status: 'failed', message: 'No connection.' })
  await act(() => showTextOf(item))
  await screen.findByText('No connection.')
  getText.mockResolvedValue(ok())
  await press('Try again')
  await waitFor(() => expect(screen.getByText('A kite needs wind.')).toBeOnTheScreen())
})

const RECIPE = 'Two cups of flour\nhttps://example.org/bread\nدو کپ آٹا'

it('shows the words below it first, and asks before a link opens', async () => {
  getWordsBelow.mockResolvedValue(RECIPE)
  await open()
  await screen.findByText('The red kites are back.')
  expect(screen.getByRole('header', { name: 'The words below it' })).toBeOnTheScreen()
  expect(screen.getByRole('header', { name: 'What is said' })).toBeOnTheScreen()
  // Urdu begins at the right, so it is a text of its own.
  expect(screen.getByText('دو کپ آٹا', { exact: true })).toBeOnTheScreen()
  openLinkBelow.mockResolvedValue('Android could not open your browser.')
  await fireEvent.press(screen.getByRole('link', { name: 'https://example.org/bread' }))
  expect(openLinkBelow).toHaveBeenCalledWith({ address: 'https://example.org/bread' })
  expect(await screen.findByText('Android could not open your browser.')).toBeOnTheScreen()

  await type('flour')
  expect(screen.queryByText('The red kites are back.')).toBeNull()
  await press('Copy 1 place')
  expect(copyText).toHaveBeenLastCalledWith({
    ...{ videoId: 'kites_00001', language: 'en', words: 'flour' },
  })
  await type('wind')
  expect(screen.queryByRole('header', { name: 'The words below it' })).toBeNull()
})

it('shows the words below a video without subtitles, and asks for no text of a photo', async () => {
  getWordsBelow.mockResolvedValue(RECIPE)
  getText.mockResolvedValue({ status: 'none' })
  await open()
  await screen.findByText('This video has no subtitles.')
  await press('Copy text')
  expect(copyText).toHaveBeenLastCalledWith({ videoId: 'kites_00001', words: '' })
  getText.mockClear()
  await act(() => showTextOf({ ...item, quality: { kind: 'photo' } }))
  await screen.findByText(/Two cups of flour/)
  expect(getText).not.toHaveBeenCalled()
  expect(screen.queryByRole('header', { name: 'What is said' })).toBeNull()
})
