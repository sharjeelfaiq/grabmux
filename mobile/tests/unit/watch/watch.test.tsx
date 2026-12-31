import { FAVOURITES, type HistoryList } from '@shared/api'
import { useAppStore } from '@shared/ui/app/app-store'
import { WHOLE_HISTORY } from '@shared/ui/saved/history-view'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import {
  AccessibilityInfo,
  AppState,
  DeviceEventEmitter,
  Dimensions,
  StyleSheet,
} from 'react-native'
import { fillsScreen } from '@/features/watch/size'
import { phone } from '../../native/engine'
import { players } from '../../native/video'

let items: HistoryList = []
const openFromHistory = jest.fn(() => Promise.resolve<string | null>(null))
const deleteSavedFiles = jest.fn(() => Promise.resolve([]))
const changeCollections = jest.fn(() => Promise.resolve<never[]>([]))
Object.assign(globalThis, {
  grabmux: {
    onDownloadEvent: () => () => undefined,
    onQueueChange: () => () => undefined,
    getPicture: () => Promise.resolve(null),
    getCollections: () => Promise.resolve([]),
    getHistory: () => Promise.resolve(items),
    getFailed: () => Promise.resolve([]),
    getRemembered: () => Promise.resolve([]),
    getSavedSubtitles: () => Promise.resolve([]),
    openFromHistory,
    deleteSavedFiles,
    changeCollections,
  },
})
// The stores listen to it as soon as they are loaded.
const { useHistoryStore } = jest.requireActual<typeof import('@shared/ui/saved/history-store')>(
  '@shared/ui/saved/history-store',
)
const { useWatchStore } = jest.requireActual<typeof import('@shared/ui/watch/watch-store')>(
  '@shared/ui/watch/watch-store',
)
const { tellBySound } = jest.requireActual<typeof import('@/features/listen/play-sound')>(
  '@/features/listen/play-sound',
)
const { goBack } = jest.requireActual<typeof import('@/features/app/place-store')>(
  '@/features/app/place-store',
)
const { WatchPage } = jest.requireActual<typeof import('@/pages/watch-page')>('@/pages/watch-page')

const SCREEN = { width: 400, height: 800 }
const saved = (id: number): HistoryList[number] => ({
  ...{ id, videoId: `kites_${id}`, title: `Kites ${id}`, quality: { kind: 'best' } },
  ...{ file: `content://${id}#${id}.mp4`, finishedAt: 10 - id, durationSeconds: 60, bytes: 5 },
})
const watch = () => useWatchStore.getState()
const button = (name: string) => screen.getByRole('button', { name })
const press = (name: string) => fireEvent.press(button(name))
const tapMiddle = async (name: string) => {
  await fireEvent.press(button(name), { nativeEvent: { locationX: 200, locationY: 300 } })
  // It counts when no second one has followed.
  await waitFor(() => expect(screen.queryByRole('button', { name })).toBeNull())
}
const heart = () => screen.getByRole('togglebutton', { name: 'Favourite' })
const isFavourite = () => heart().props['accessibilityState'] as object
/** The one in view, and the next one. */
const player = () => players.find(({ playing }) => playing)!
const sources = () => players.map(({ source }) => source).sort()

const pages = () => screen.container.queryAll((node) => 'pagingEnabled' in node.props).at(-1)!
/** What Android does when a finger moves the pages and lets go. */
async function swipeTo(at: number) {
  const nativeEvent = {
    contentOffset: { x: 0, y: at * SCREEN.height },
    contentSize: { width: SCREEN.width, height: items.length * SCREEN.height },
    layoutMeasurement: SCREEN,
  }
  await fireEvent.scroll(pages(), { nativeEvent })
  await fireEvent(pages(), 'momentumScrollEnd', { nativeEvent })
}
const hold = async (x: number) => {
  await fireEvent(button('Pause'), 'longPress', { nativeEvent: { locationX: x } })
}

async function open(at = 1, change: (items: HistoryList) => HistoryList = (items) => items) {
  items = change([1, 2, 3, 4].map(saved))
  useHistoryStore.setState({ items, view: WHOLE_HISTORY, problem: null, deleting: null })
  await act(() => watch().open(items[at]!))
  await render(<WatchPage />)
  await fireEvent(screen.root!, 'layout', { nativeEvent: { layout: SCREEN } })
  // The list draws the next one as soon as it knows its own size.
  await fireEvent(pages(), 'layout', { nativeEvent: { layout: SCREEN } })
  await fireEvent(pages(), 'contentSizeChange', 400, 3200)
  await swipeTo(at)
  const ready = items.slice(at, at + 2).filter(({ file }) => file.endsWith('mp4'))
  await waitFor(() => expect(players).toHaveLength(ready.length))
  await act(() => players.forEach((one) => one.load()))
}
/** What happens then is not the answer to what the app has just done. */
let passed = 0
const realNow = Date.now
const later = () => void (passed += 2000)
beforeEach(() => {
  jest.clearAllMocks()
  Date.now = () => realNow() + passed
})
afterAll(() => void (Date.now = realNow))
afterEach(() => act(() => useAppStore.getState().openPage('home')))

it('plays only the video in view, and makes the next one ready', async () => {
  await open()
  expect(screen.getByText('Kites 2')).toBeOnTheScreen()
  expect(sources()).toEqual(['content://2', 'content://3'])
  expect(player().source).toBe('content://2')
  await swipeTo(2)
  expect(screen.getByText('Kites 3')).toBeOnTheScreen()
  await waitFor(() => expect(sources()).toEqual(['content://3', 'content://4']))
  expect(player().source).toBe('content://3')
  // Nothing comes after the last one.
  await swipeTo(3)
  expect(sources()).toEqual(['content://4'])
  expect(pages().props['pagingEnabled']).toBe(true)
  // Without it, a short flick falls back to the same video.
  expect(pages().props['snapToInterval']).toBe(SCREEN.height)
})

/** A screen reader does not know the next one yet. */
const HIDDEN_TOO = { includeHiddenElements: true }

it('fills an upright screen with an upright video, and shows any other whole', async () => {
  await open()
  const sizes = () =>
    screen.getAllByTestId('scaled', HIDDEN_TOO).map((one) => StyleSheet.flatten(one.props['style']))
  // The screen is 400 x 800, and 9 x 16 is a little wider than that.
  const larger = { transform: [{ scale: expect.closeTo(1.125, 3) as number }] }
  expect(sizes()).toEqual([expect.objectContaining(larger), expect.objectContaining(larger)])
  await act(() => player().load({ isSupported: true, size: { width: 1920, height: 1080 } }))
  expect(sizes()[0]).toMatchObject({ transform: [{ scale: 1 }] })
})

it('pauses with a touch, and plays fast while an edge is held', async () => {
  await open()
  const now = player()
  await tapMiddle('Pause')
  expect(now.playing).toBe(false)
  await tapMiddle('Play')
  expect(now.playing).toBe(true)
  await hold(20)
  expect(now.playbackRate).toBe(2)
  expect(screen.getByText('2x')).toBeOnTheScreen()
  await fireEvent(button('Pause'), 'pressOut')
  expect(now.playbackRate).toBe(1)
})

it('opens the options with a hold in the middle and with their button', async () => {
  await open()
  await hold(200)
  await fireEvent.press(screen.getByRole('radio', { name: '1.5x' }))
  expect(player().playbackRate).toBe(1.5)
  await fireEvent.press(screen.getByRole('radio', { name: 'Next video' }))
  await press('Close')
  expect(player().loop).toBe(false)
  await act(() => player().send('playToEnd'))
  expect(screen.getByText('Kites 3')).toBeOnTheScreen()

  await press('Options')
  await press('Only the video')
  expect(screen.queryByRole('button', { name: 'Back' })).toBeNull()
  expect(screen.getByText(/^Hold the middle/)).toBeOnTheScreen()
  // The back button of the phone brings the buttons back first.
  await act(() => void goBack())
  expect(button('Back')).toBeOnTheScreen()
  await press('Back')
  expect(watch().list).toBeNull()
  expect(players).toEqual([])
})

it('lists the touches that no button shows', async () => {
  await open()
  await press('Options')
  expect(screen.queryByText('Swipe up or down')).toBeNull()
  await press('Touches')
  expect(screen.getByText('Swipe up or down')).toBeOnTheScreen()
  expect(screen.getByText('Hold the left or right side')).toBeOnTheScreen()
  await press('Touches')
  expect(screen.queryByText('Swipe up or down')).toBeNull()
  await press('Close')
})

it('shares, opens elsewhere and deletes only after a question', async () => {
  await open()
  await press('Share')
  expect(phone.shared).toHaveLength(1)
  expect(watch().isPaused).toBe(true)
  await press('Options')
  await press('Open in another app')
  expect(openFromHistory).toHaveBeenCalledWith({ id: 2, action: 'open', index: undefined })
  expect(watch().isPaused).toBe(true)
  await press('Play')
  await press('Options')
  await press('Delete file')
  expect(player()).toBeUndefined()
  expect(deleteSavedFiles).not.toHaveBeenCalled()
  items = items.filter(({ id }) => id !== 2)
  await press('Delete the file')
  expect(deleteSavedFiles).toHaveBeenCalledWith({ ids: [2] })
  expect(screen.getByText('Kites 3')).toBeOnTheScreen()
})

it('marks a favourite while the video goes on, and says when that failed', async () => {
  await open()
  changeCollections.mockImplementationOnce(() => {
    items = items.map((one) => (one.id === 2 ? { ...one, collections: [FAVOURITES.id] } : one))
    return Promise.resolve([])
  })
  await act(async () => void (await fireEvent.press(heart())))
  expect(changeCollections).toHaveBeenCalledWith({
    ...{ do: 'put', id: FAVOURITES.id, add: [2], takeOut: [] },
  })
  expect(isFavourite()).toEqual({ checked: true })
  expect(player().playing).toBe(true)
  // The next one is not marked with it.
  await swipeTo(2)
  expect(isFavourite()).toEqual({ checked: false })

  changeCollections.mockRejectedValueOnce(new Error('disk full'))
  await act(async () => void (await fireEvent.press(heart())))
  expect(await screen.findByText(/^The collections could not be changed/)).toBeOnTheScreen()
  expect(isFavourite()).toEqual({ checked: false })
})

it('puts the buttons beside each other in a low window', async () => {
  const around = () => heart().parent!.props['style'] as object
  await open()
  expect(around()).toMatchObject({ flexDirection: 'column' })
  await act(
    () => void Dimensions.set({ window: { width: 800, height: 400, scale: 1, fontScale: 1 } }),
  )
  expect(around()).toMatchObject({ flexDirection: 'row' })
})

it('leaves out what it cannot play, with a short message', async () => {
  await open(0)
  const next = players.find(({ source }) => source === 'content://2')!
  await act(() => next.load({ isSupported: false, size: { width: 1, height: 1 } }))
  // Nothing is said before the user comes to it.
  expect(screen.getByText('Kites 1')).toBeOnTheScreen()
  await swipeTo(1)
  expect(await screen.findByText(/cannot be played here: Kites 2$/)).toBeOnTheScreen()
  expect(screen.getByText('Kites 3')).toBeOnTheScreen()
})

it('gives one light tap when holding begins something, and when letting go would count', async () => {
  await open()
  phone.felt.length = 0
  await tapMiddle('Pause')
  await tapMiddle('Play')
  expect(phone.felt).toEqual([])
  await hold(10)
  await hold(SCREEN.width / 2)
  expect(phone.felt).toEqual(['hold', 'hold'])
  await press('Close')

  const at = (part: number) => ({
    nativeEvent: {
      contentOffset: { x: 0, y: part * SCREEN.height },
      contentSize: { width: SCREEN.width, height: items.length * SCREEN.height },
      layoutMeasurement: SCREEN,
    },
  })
  const scrollTo = (part: number) => fireEvent.scroll(pages(), at(part))
  await fireEvent(pages(), 'scrollBeginDrag', at(1))
  await scrollTo(1.4)
  expect(phone.felt).toHaveLength(2)
  await scrollTo(1.6)
  await scrollTo(1.8)
  expect(phone.felt).toEqual(['hold', 'hold', 'pass'])
  // Back to where the finger began, so nothing will change.
  await scrollTo(1.2)
  await fireEvent(pages(), 'scrollEndDrag', at(1.2))
  await scrollTo(1.9)
  expect(phone.felt).toHaveLength(3)
})

it('shows a saved photo between two videos, with only what a photo needs', async () => {
  await open(0, (items) =>
    items.map((one) => (one.id === 2 ? { ...one, file: 'content://2#2.jpg' } : one)),
  )
  expect(sources()).toEqual(['content://1'])
  await swipeTo(1)
  const photo = await screen.findByRole('image', { name: 'Kites 2' })
  expect(photo).toBeOnTheScreen()
  expect(player()).toBeUndefined()
  expect(screen.queryByRole('button', { name: 'Sound off' })).toBeNull()
  expect(screen.queryByLabelText('Position')).toBeNull()
  await fireEvent.press(photo)
  expect(screen.getByText('Kites 2')).toBeOnTheScreen()
  for (const name of ['Share', 'Collections']) expect(button(name)).toBeOnTheScreen()
  expect(heart()).toBeOnTheScreen()
  await fireEvent(photo, 'longPress')
  for (const name of ['Open in another app', 'Delete file']) expect(button(name)).toBeOnTheScreen()
  for (const name of ['Listen only', 'Read the text', 'Only the video'])
    expect(screen.queryByRole('button', { name })).toBeNull()
  expect(screen.queryByRole('radio')).toBeNull()
  await press('Close')
  await swipeTo(2)
  await waitFor(() => expect(player()?.source).toBe('content://3'))
})

it('leaves out a photo that the phone cannot show', async () => {
  await open(0, (items) =>
    items.map((one) => (one.id === 2 ? { ...one, file: 'content://2#2.jpg' } : one)),
  )
  await swipeTo(1)
  await screen.findByRole('image', { name: 'Kites 2' })
  const [picture] = screen.container.queryAll((node) => node.props['resizeMode'] === 'contain')
  await fireEvent(picture!, 'error')
  expect(await screen.findByText(/cannot be shown here: Kites 2$/)).toBeOnTheScreen()
})

it('stops for a call, without headphones and behind another app', async () => {
  const listen = jest.spyOn(AppState, 'addEventListener')
  await open()
  const change = listen.mock.calls.find(([name]) => name === 'change')![1]
  const now = player()
  later()
  await act(() => now.turn(false))
  expect(button('Play')).toBeOnTheScreen()
  await press('Play')
  await act(() => phone.send('onHeadphonesOut'))
  expect(now.playing).toBe(false)
  await press('Play')
  await act(() => change('background'))
  expect(now.playing).toBe(false)
  // Expo starts it again by itself, and the user did not ask for that.
  later()
  await act(() => change('active'))
  await act(() => now.turn(true))
  expect(now.playing).toBe(false)
  await act(() => useAppStore.getState().openPage('home'))
  await screen.unmount()
  expect(phone.isWatchingHeadphones).toBe(false)
})

it('has keys and buttons for those who do not swipe', async () => {
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true)
  await open()
  await press('Next video')
  expect(screen.getByText('Kites 3')).toBeOnTheScreen()
  await press('Video before this one')
  await press('Video before this one')
  expect(button('Video before this one')).toBeDisabled()
  const key = (eventType: string) =>
    act(() => DeviceEventEmitter.emit('onHWKeyEvent', { eventType, eventKeyAction: 0 }))
  await key('down')
  expect(screen.getByText('Kites 2')).toBeOnTheScreen()
  await key('right')
  expect(player().currentTime).toBe(5)
})

it('follows the button on headphones, which reaches only the player', async () => {
  await open()
  const now = player()
  later()
  await act(() => now.turn(false))
  expect(button('Play')).toBeOnTheScreen()
  later()
  await act(() => now.turn(true))
  expect(button('Pause')).toBeOnTheScreen()
  // The one that is only made ready stays silent.
  const next = players.find((one) => one !== now)!
  await act(() => next.turn(true))
  expect(next.playing).toBe(false)
})

it('keeps every touch from the view of Expo, which would tell of it twice', async () => {
  await open()
  const [picture] = screen.getAllByTestId('picture-contain')
  expect(picture!.parent!.props['pointerEvents']).toBe('none')
})

it('shows the position and moves it', async () => {
  await open()
  await act(() => player().send('timeUpdate', { currentTime: 15 }))
  expect(screen.getByText('0:15 / 1:00')).toBeOnTheScreen()
  const line = screen.getByLabelText('Position')
  await fireEvent(line, 'layout', { nativeEvent: { layout: { width: 200 } } })
  await fireEvent(line, 'responderGrant', { nativeEvent: { locationX: 50, pageX: 70 } })
  await fireEvent(line, 'responderMove', { nativeEvent: { pageX: 120 } })
  expect(screen.getByText('0:30 / 1:00')).toBeOnTheScreen()
  expect(screen.getByTestId('value')).toHaveTextContent('0:30')
  await fireEvent(line, 'responderRelease', { nativeEvent: { pageX: 170 } })
  expect(player().currentTime).toBe(45)
  await fireEvent(line, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })
  expect(player().currentTime).toBe(50)
})

it('cuts off at most a quarter of an upright video, and nothing of any other', () => {
  const upright = { width: 1080, height: 2400 }
  expect(fillsScreen({ width: 1080, height: 1920 }, upright)).toBe(true)
  expect(fillsScreen({ width: 1080, height: 1350 }, upright)).toBe(false)
  expect(fillsScreen({ width: 1920, height: 1080 }, upright)).toBe(false)
  expect(fillsScreen({ width: 1080, height: 1920 }, { width: 2400, height: 1080 })).toBe(false)
})

it('is not disturbed by a sound of Grabmux while it plays', async () => {
  phone.sounds = []
  await open()
  tellBySound('saved')
  expect(phone.sounds).toEqual([])
  await act(() => watch().change({ isPaused: true }))
  tellBySound('saved')
  expect(phone.sounds).toEqual(['saved'])
})
