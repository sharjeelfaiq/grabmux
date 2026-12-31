import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { AccessibilityInfo, BackHandler, Keyboard } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import { PULL } from '@/ui/motion'

// The whole app with the real backend. Fingers are tried in scripts/emulator/swipe-back-tests.mjs.
const options = { version: '1.0.0', isRelease: false, databaseName: 'swipe-back.db' }
globalThis.grabmux = startBackend(options).client
const { App } = jest.requireActual<typeof import('@/app')>('@/app')
const { useAppStore } = jest.requireActual<typeof import('@shared/ui/app/app-store')>(
  '@shared/ui/app/app-store',
)
const { useGuideStore } = jest.requireActual<typeof import('@shared/ui/guide/guide-store')>(
  '@shared/ui/guide/guide-store',
)
const places = jest.requireActual<typeof import('@/features/app/place-store')>(
  '@/features/app/place-store',
)
const { showText } = jest.requireActual<typeof import('@/features/app/text-store')>(
  '@/features/app/text-store',
)

const { openPage, openSetting } = useAppStore.getState()
const pages = () => screen.getByTestId('pages')
const swipe = () => fireEvent(pages(), 'away')
const field = () => screen.queryByLabelText('Video link')
const isAt = (title: string) =>
  title === 'Search' ? field() !== null : screen.queryByRole('header', { name: title }) !== null
const all = { includeHiddenElements: true }

async function start(...steps: (() => void)[]) {
  await useAppStore.getState().confirmNotice()
  await act(() => {
    places.showPart('downloading')
    openPage('home')
  })
  await render(<App />)
  await waitFor(() => expect(screen.getAllByRole('tab').length).toBeGreaterThan(1))
  for (const step of steps) await act(step)
}

const settings = () => openPage('settings')
const search = () => places.openSearch()
const log = () => showText({ title: 'Log', text: 'one line' })
const DOWNLOADING = 'Downloading'
const FUNCTIONS = 'What Grabmux can do'

it.each<[string, string, (() => void)[]]>([
  ['Settings', DOWNLOADING, [settings]],
  ['Which sites work', 'Settings', [settings, () => openPage('sites')]],
  ['Which sites work', 'Search', [search, () => openPage('sites')]],
  ['Apps', 'Settings', [settings, () => openPage('apps')]],
  ['About and licences', 'Settings', [settings, () => openPage('about')]],
  [FUNCTIONS, 'Settings', [settings, () => useGuideStore.getState().show('settings')]],
  [FUNCTIONS, DOWNLOADING, [() => useGuideStore.getState().show('videos')]],
  ['Search', DOWNLOADING, [search]],
  ['Planned', DOWNLOADING, [() => places.openExtra('planned')]],
  ['Unfinished downloads', DOWNLOADING, [() => places.openExtra('unfinished')]],
  ['Following', DOWNLOADING, [() => places.openExtra('lists')]],
  ['Log', DOWNLOADING, [log]],
  ['Log', 'About and licences', [settings, () => openPage('about'), log]],
])('goes from %s to %s, like the Back button', async (title, before, steps) => {
  await start(...steps)
  expect(isAt(title)).toBe(true)
  expect(pages().props['isOn']).toBe(true)
  await swipe()
  expect(isAt(title)).toBe(false)
  expect(isAt(before)).toBe(true)

  for (const step of steps) await act(step)
  expect(isAt(title)).toBe(true)
  await act(() => void places.goBack())
  expect(isAt(title)).toBe(false)
  expect(isAt(before)).toBe(true)
})

it('goes two steps back with two swipes, and no further', async () => {
  await start(settings, () => openPage('about'))
  await swipe()
  expect(isAt('Settings')).toBe(true)
  await swipe()
  expect(isAt(DOWNLOADING)).toBe(true)
  // The parts of the bar have a swipe of their own, and so has a video.
  expect(pages().props['isOn']).toBe(false)
  await act(() => openPage('watch'))
  expect(pages().props['isOn']).toBe(false)
})

it('keeps the page before as it was, and nobody finds it below the other one', async () => {
  await start(settings)
  const line = screen.getByText('Which sites work')
  const dismiss = jest.spyOn(Keyboard, 'dismiss')
  await act(() => openPage('about'))
  expect(dismiss).toHaveBeenCalled()
  expect(screen.queryByText('Which sites work')).toBeNull()
  expect(screen.getByText('Which sites work', all)).toBe(line)
  expect(screen.queryAllByRole('tab')).toHaveLength(0)
  await swipe()
  expect(screen.getByText('Which sites work')).toBe(line)
})

it('closes a panel for as long as another page covers its own', async () => {
  await start(settings)
  await act(async () => void (await fireEvent.press(screen.getByText('Quality'))))
  expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy()
  await act(log)
  expect(screen.queryAllByRole('button', { name: 'Close', ...all })).toHaveLength(0)
  expect(isAt('Log')).toBe(true)
  await swipe()
  expect(isAt('Settings')).toBe(true)
})

it('opens the line of a setting also when Settings lie below', async () => {
  await start(settings, () => useGuideStore.getState().show('settings'))
  await act(() => openSetting('Saving', 'Quality'))
  expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy()
})

it('keeps what was half typed in the search', async () => {
  await start(search)
  await act(async () => void (await fireEvent.changeText(field()!, 'red ki')))
  await swipe()
  expect(field()).toBeNull()
  await act(search)
  expect(field()!.props['value']).toBe('red ki')
  // It was emptied, so there is nothing to keep.
  await act(async () => void (await fireEvent.changeText(field()!, '')))
  await act(() => void places.goBack())
  await act(search)
  expect(field()!.props['value']).toBe('')
})

it.each([true, false])('glides only when Android shows animations: %s', async (hasMotion) => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(!hasMotion)
  await start(settings)
  expect(pages().props).toMatchObject({ damping: 0.9, stiffness: hasMotion ? 700 : 0, ...PULL })
})

it('leaves the back gesture of Android as it was', async () => {
  const add = jest.spyOn(BackHandler, 'addEventListener')
  await start(settings, () => openPage('about'))
  const back = add.mock.calls[0]![1]
  await act(() => void back({} as never))
  expect(isAt('Settings')).toBe(true)
})
