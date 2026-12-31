import type { HistoryList } from '@shared/api'
import { useAppStore } from '@shared/ui/app/app-store'
import { WHOLE_HISTORY } from '@shared/ui/saved/history-view'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import { players } from '../../native/video'

let items: HistoryList = []
const nothing = () => () => undefined
const none = () => Promise.resolve([])
Object.assign(globalThis, {
  grabmux: {
    ...{ onDownloadEvent: nothing, onQueueChange: nothing, getSavedSubtitles: none },
    ...{ getCollections: none, getFailed: none, getRemembered: none },
    getPicture: () => Promise.resolve(null),
    getHistory: () => Promise.resolve(items),
  },
})
// The stores listen to it as soon as they are loaded.
const { useHistoryStore } = jest.requireActual<typeof import('@shared/ui/saved/history-store')>(
  '@shared/ui/saved/history-store',
)
const { useWatchStore } = jest.requireActual<typeof import('@shared/ui/watch/watch-store')>(
  '@shared/ui/watch/watch-store',
)
const { WatchPage } = jest.requireActual<typeof import('@/pages/watch-page')>('@/pages/watch-page')

const SCREEN = { width: 400, height: 800 }
const kites = (id: number, file = `content://${id}#${id}.mp4`): HistoryList[number] => ({
  ...{ id, videoId: `kites_${id}`, title: `Kites ${id}`, quality: { kind: 'best' } },
  ...{ file, finishedAt: 100 - id, durationSeconds: 60, bytes: 5 },
})
const store = () => useWatchStore.getState()
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const player = () => players.find(({ playing }) => playing)
const order = () => store().list!.map(({ title }) => title)
/** The title on the page, which the user reads. */
const isShown = (title: string) => expect(screen.getByText(title)).toBeOnTheScreen()

const pages = () => screen.getByTestId('videos')
/** Android says so after a finger has moved the pages, and after the page has done it. */
async function moveTo(at: number, isByFinger = true) {
  const nativeEvent = {
    contentOffset: { x: 0, y: at * SCREEN.height },
    contentSize: { width: SCREEN.width, height: order().length * SCREEN.height },
    layoutMeasurement: SCREEN,
  }
  await fireEvent.scroll(pages(), { nativeEvent })
  if (isByFinger) await fireEvent(pages(), 'momentumScrollEnd', { nativeEvent })
}

async function open(at: number, all: HistoryList) {
  items = all
  useHistoryStore.setState({ items, view: WHOLE_HISTORY, filter: 'all', problem: null })
  await act(() => store().open(items[at]!))
  await render(<WatchPage />)
  await fireEvent(screen.root!, 'layout', { nativeEvent: { layout: SCREEN } })
  await fireEvent(pages(), 'layout', { nativeEvent: { layout: SCREEN } })
  await fireEvent(pages(), 'contentSizeChange', SCREEN.width, all.length * SCREEN.height)
  await moveTo(at)
}
async function choose(name: string) {
  await press('Options')
  await fireEvent.press(screen.getByRole('radio', { name }))
  expect(screen.getByRole('radio', { name })).toBeChecked()
  await press('Close')
}
afterEach(async () => {
  await act(() => useAppStore.getState().openPage('home'))
  store().change({ after: 'repeat' })
})

const FIVE = [1, 2, 3, 4, 5].map((id) => kites(id))

it('goes on with any other video of the list, and back to the one before', async () => {
  await open(3, FIVE)
  await waitFor(() => expect(player()?.source).toBe('content://4'))
  Object.assign(player()!, { currentTime: 25 })
  await choose('Shuffle')
  expect(order()[0]).toBe('Kites 4')
  expect(order().toSorted()).toEqual(['Kites 1', 'Kites 2', 'Kites 3', 'Kites 4', 'Kites 5'])
  await moveTo(0, false)
  // It stands on another page now, and plays on from the same place.
  isShown('Kites 4')
  await waitFor(() => expect(player()).toMatchObject({ source: 'content://4', currentTime: 25 }))
  expect(player()!.loop).toBe(false)

  const [, second, third] = order()
  await moveTo(1)
  isShown(second!)
  await waitFor(() => expect(player()?.source).toBe(second!.replace('Kites ', 'content://')))
  await act(() => player()!.send('playToEnd'))
  isShown(third!)
  await moveTo(1)
  isShown(second!)
  await moveTo(0)
  isShown('Kites 4')

  await choose('Next video')
  expect([order()[3], store().at]).toEqual(['Kites 4', 3])
  await moveTo(3, false)
  await waitFor(() => expect(player()?.source).toBe('content://4'))
})

it('ends after one video, and after the second of two', async () => {
  await open(0, FIVE.slice(0, 1))
  await choose('Shuffle')
  await act(() => player()!.send('playToEnd'))
  expect(store()).toMatchObject({ at: 0, isPaused: true })
  await act(() => useAppStore.getState().openPage('home'))
  await screen.unmount()

  // The choice is still there for the next video.
  await open(0, FIVE.slice(0, 2))
  expect(store().after).toBe('shuffle')
  await act(() => player()!.send('playToEnd'))
  isShown('Kites 2')
  await moveTo(1)
  await waitFor(() => expect(player()?.source).toBe('content://2'))
  await act(() => player()!.send('playToEnd'))
  expect(store()).toMatchObject({ at: 1, isPaused: true })
})

it('has the buttons of a screen reader, and a photo between the videos', async () => {
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true)
  await open(0, [kites(1), kites(2, 'content://2#2.jpg')])
  await choose('Shuffle')
  expect(screen.getByRole('button', { name: 'Video before this one' })).toBeDisabled()
  await press('Next photo')
  expect(await screen.findByRole('image', { name: 'Kites 2' })).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Next video' })).toBeDisabled()
  await press('Video before this one')
  isShown('Kites 1')
})

it('passes over a file that is gone, and one that is deleted meanwhile', async () => {
  await open(0, [...FIVE.slice(0, 4), { ...kites(5), bytes: null }])
  await choose('Shuffle')
  expect(order()).not.toContain('Kites 5')
  const [, gone, next, deleted] = order()
  items = items.filter(({ title }) => title !== gone)
  await moveTo(1)
  await act(() => store().fail())
  expect(await screen.findByText(`Left out, because it was moved or deleted: ${gone}`)).toBeTruthy()
  isShown(next!)
  await act(() =>
    useHistoryStore.setState({ items: items.filter(({ title }) => title !== deleted) }),
  )
  expect(order()).toEqual(['Kites 1', next])
  isShown(next!)
})

it('stays in the filter that is open', async () => {
  items = [kites(1, 'content://1#1.jpg'), ...FIVE.slice(1)]
  useHistoryStore.setState({ items, view: WHOLE_HISTORY, filter: 'video' })
  store().change({ after: 'shuffle' })
  await act(() => store().open(items[2]!))
  expect(order().toSorted()).toEqual(['Kites 2', 'Kites 3', 'Kites 4', 'Kites 5'])
  expect(order()[0]).toBe('Kites 3')
})
