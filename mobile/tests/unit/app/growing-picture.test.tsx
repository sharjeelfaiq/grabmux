import type { HistoryList } from '@shared/api'
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native'
import type { ComponentRef, ReactNode } from 'react'
import { AccessibilityInfo, type ScrollView } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import type { Box } from '@/features/saved/picture-places'

// The picture of a saved video grows into the page Watch and shrinks back. How it looks is tried in
// scripts/emulator/grow-tests.mjs, because nothing has a size here.
const mockRoom: Box = { x: 0, y: 0, width: 400, height: 800 }
/** Where the pictures are in the list, by the number of the video. */
const mockPlaces = new Map<number, Box>()
jest.mock('@/features/saved/picture-places', () => {
  const actual = jest.requireActual<typeof import('@/features/saved/picture-places')>(
    '@/features/saved/picture-places',
  )
  const boxOf: typeof actual.boxOf = (view) => {
    if (!view) return null
    const isOf = ([id]: [number, Box]) => actual.placeOn('parts', id)?.view.current === view
    return [...mockPlaces].find(isOf)?.[1] ?? mockRoom
  }
  return { ...actual, boxOf }
})

const options = { version: '1.0.0', isRelease: false, databaseName: 'grow.db' }
globalThis.grabmux = startBackend(options).client
const { App } = jest.requireActual<typeof import('@/app')>('@/app')
const { useAppStore } = jest.requireActual<typeof import('@shared/ui/app/app-store')>(
  '@shared/ui/app/app-store',
)
const { useWatchStore } = jest.requireActual<typeof import('@shared/ui/watch/watch-store')>(
  '@shared/ui/watch/watch-store',
)
const { useScrollPlace } =
  jest.requireActual<typeof import('@/pages/scroll-place')>('@/pages/scroll-place')
const { IsCovered, PageName } =
  jest.requireActual<typeof import('@/ui/moving-page')>('@/ui/moving-page')
const { goBack, showPart } = jest.requireActual<typeof import('@/features/app/place-store')>(
  '@/features/app/place-store',
)

const saved = (id: number): HistoryList[number] => ({
  ...{ id, videoId: `kites_0000${id}`, title: `Kites ${id}`, quality: { kind: 'best' } },
  ...{ file: `content://${id}#${id}.mp4`, finishedAt: 10 - id, durationSeconds: 60, bytes: 5 },
})
const all = { includeHiddenElements: true }
const growing = () => screen.queryByTestId('growing', all)
const styleOf = (view: { props: Record<string, unknown> }) =>
  Object.assign({}, ...[view.props['style']].flat(3)) as Record<string, unknown>
const isHidden = (id: number) => {
  const [frame] = screen.getByRole('button', { name: `Watch: Kites ${id}`, ...all }).children
  return styleOf(frame as { props: Record<string, unknown> })['opacity'] === 0
}
const press = (name: string) =>
  act(async () => void (await fireEvent.press(screen.getByRole('button', { name }))))

async function start({
  hasMotion = true,
  picture = 'data:image/jpeg;base64,AA==' as string | null,
} = {}) {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(!hasMotion)
  jest.spyOn(grabmux, 'getHistory').mockResolvedValue([1, 2, 3].map(saved))
  jest.spyOn(grabmux, 'getPicture').mockResolvedValue(picture)
  await useAppStore.getState().confirmNotice()
  await act(() => showPart('saved'))
  await render(<App />)
  await screen.findByRole('button', { name: 'Watch: Kites 2' })
  // The pictures are loaded, and Android has said whether it shows animations.
  await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 20))))
  mockPlaces.clear()
  mockPlaces.set(1, { x: 0, y: 100, width: 400, height: 225 })
  mockPlaces.set(2, { x: 20, y: 400, width: 160, height: 90 })
  mockPlaces.set(3, { x: 220, y: 400, width: 160, height: 90 })
}
/** From here on time stands still until a test lets it go on. */
const stopTime = () => jest.useFakeTimers({ doNotFake: ['queueMicrotask', 'nextTick'] })
const goOn = () => act(async () => void (await jest.advanceTimersByTimeAsync(1000)))
afterEach(async () => {
  jest.useRealTimers()
  await act(() => useAppStore.getState().openPage('home'))
  jest.restoreAllMocks()
})

it('grows from its place, waits for the video, and goes back to its place', async () => {
  await start()
  stopTime()
  await press('Watch: Kites 2')
  // As wide as the screen, in the middle, and in the shape that it has in the list.
  expect(styleOf(growing()!)).toMatchObject({ left: 0, top: 287.5, width: 400, height: 225 })
  expect(isHidden(2)).toBe(true)
  // The list is still seen below the black that comes, and the page can be used.
  const pages = () => screen.getByTestId('pages').props
  expect(pages()).toMatchObject({ isClear: true, isOn: false })
  expect(screen.getByText('Kites 2')).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Back' })).toBeOnTheScreen()

  await goOn()
  expect(pages()['isClear']).toBe(false)
  // The video has no picture yet.
  expect(growing()).not.toBeNull()
  await act(() => useWatchStore.getState().change({ isMuted: true }))
  await fireEvent(screen.getByTestId('watch'), 'layout', { nativeEvent: { layout: mockRoom } })
  await fireEvent(screen.getAllByTestId(/^picture-/, all)[0]!, 'firstFrameRender')
  await goOn()
  expect(growing()).toBeNull()

  await act(() => void goBack())
  expect(screen.queryByTestId('watch', all)).toBeNull()
  expect(growing()).not.toBeNull()
  expect(isHidden(2)).toBe(true)
  // A press counts meanwhile.
  expect(screen.getByRole('button', { name: 'Watch: Kites 3' })).toBeOnTheScreen()
  await goOn()
  expect(growing()).toBeNull()
  expect(isHidden(2)).toBe(false)
})

it('goes back to the video that was watched last', async () => {
  await start()
  stopTime()
  await press('Watch: Kites 1')
  await goOn()
  await act(() => useWatchStore.getState().show(2))
  expect(growing()).toBeNull()
  await act(() => void goBack())
  expect(isHidden(3)).toBe(true)
  expect(isHidden(1)).toBe(false)
  await goOn()
  expect(isHidden(3)).toBe(false)
})

it('turns round in the middle of opening, and opens again at once', async () => {
  await start()
  stopTime()
  await press('Watch: Kites 2')
  await act(() => void goBack())
  expect(screen.queryByTestId('watch', all)).toBeNull()
  expect(growing()).not.toBeNull()
  await press('Watch: Kites 3')
  expect(screen.getByTestId('watch')).toBeOnTheScreen()
  await goOn()
  await act(() => void goBack())
  await goOn()
  expect(growing()).toBeNull()
  for (const id of [1, 2, 3]) expect(isHidden(id)).toBe(false)
})

it.each<[string, () => void, string | null]>([
  ['is out of view', () => mockPlaces.set(2, { x: 20, y: 900, width: 160, height: 90 }), 'data:,'],
  ['has no picture', () => undefined, null],
])('only fades when it %s', async (_why, change, picture) => {
  await start({ picture })
  change()
  stopTime()
  await press('Watch: Kites 2')
  expect(growing()).toBeNull()
  expect(screen.getByTestId('pages').props['isClear']).toBe(true)
  await goOn()
  expect(screen.getByTestId('pages').props['isClear']).toBe(false)
  await act(() => void goBack())
  expect(growing()).toBeNull()
  await goOn()
  expect(screen.getByRole('button', { name: 'Watch: Kites 2' })).toBeOnTheScreen()
})

it('leaves the picture out when the phone is turned meanwhile', async () => {
  await start()
  stopTime()
  await press('Watch: Kites 2')
  const turn = (layout: object) =>
    fireEvent(screen.getByTestId('watch'), 'layout', { nativeEvent: { layout } })
  await turn(mockRoom)
  expect(growing()).not.toBeNull()
  await turn({ ...mockRoom, width: 800, height: 400 })
  expect(growing()).toBeNull()
})

it('changes the page at once when Android shall not show animations', async () => {
  await start({ hasMotion: false })
  await press('Watch: Kites 2')
  expect(growing()).toBeNull()
  expect(screen.getByTestId('pages').props['isClear']).toBe(false)
  await act(() => void goBack())
  expect(growing()).toBeNull()
  await waitFor(() => expect(isHidden(2)).toBe(false))
})

it('scrolls the list below to the video that is watched, when it is out of view', async () => {
  await start()
  const below = ({ children }: { children: ReactNode }) => (
    <PageName value="parts">
      <IsCovered value>{children}</IsCovered>
    </PageName>
  )
  const { result } = await renderHook(() => useScrollPlace({ y: 300 }, 80), { wrapper: below })
  const scrollTo = jest.fn()
  result.current.ref.current = { scrollTo } as unknown as ComponentRef<typeof ScrollView>
  await act(() => useWatchStore.setState({ last: 2 }))
  expect(scrollTo).not.toHaveBeenCalled()
  // It is 1000 below the upper edge, and belongs in the middle of the 800 less the bar of 80.
  mockPlaces.set(3, { x: 220, y: 1000, width: 160, height: 90 })
  await act(() => useWatchStore.setState({ last: 3 }))
  expect(scrollTo).toHaveBeenCalledWith({ y: 985, animated: false })
})
