import { ICONS } from '@shared/ui/common/icons'
import { act, render, screen, waitFor } from '@testing-library/react-native'
import * as Clipboard from 'expo-clipboard'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { AppState, BackHandler, ToastAndroid } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import { phone } from '../../native/engine'
import { whatsapp } from '../../native/statuses'

jest.mock('react-native/Libraries/Components/ToastAndroid/ToastAndroid', () => ({
  __esModule: true,
  default: { show: jest.fn(), LONG: 1 },
}))

// The whole app with the real backend. The menu itself is tried in scripts/emulator/shortcut-tests.mjs.
const options = { version: '1.0.0', isRelease: false, databaseName: 'shortcuts.db' }
globalThis.grabmux = startBackend(options).client
const { App } = jest.requireActual<typeof import('@/app')>('@/app')
const { useAppStore } = jest.requireActual<typeof import('@shared/ui/app/app-store')>(
  '@shared/ui/app/app-store',
)
const { useVideoStore } = jest.requireActual<typeof import('@shared/ui/video/video-store')>(
  '@shared/ui/video/video-store',
)
const { useHistoryStore } = jest.requireActual<typeof import('@shared/ui/saved/history-store')>(
  '@shared/ui/saved/history-store',
)
const { useWatchStore } = jest.requireActual<typeof import('@shared/ui/watch/watch-store')>(
  '@shared/ui/watch/watch-store',
)
const { useStatusStore } = jest.requireActual<typeof import('@/features/statuses/status-store')>(
  '@/features/statuses/status-store',
)
const { showPart } = jest.requireActual<typeof import('@/features/app/place-store')>(
  '@/features/app/place-store',
)

const LINK = 'https://www.youtube.com/watch?v=kites_00001'
const copied = jest.spyOn(Clipboard, 'getStringAsync')
const toast = jest.mocked(ToastAndroid.show)
let goBack: () => unknown = () => false
let focus: (() => unknown)[] = []

beforeEach(async () => {
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_name, listener) => {
    goBack = listener as () => unknown
    return { remove: () => undefined }
  })
  focus = []
  jest.spyOn(AppState, 'addEventListener').mockImplementation((name, listener) => {
    const tell = listener as () => unknown
    if (name === 'focus') focus.push(tell)
    return { remove: () => void (focus = focus.filter((one) => one !== tell)) }
  })
  copied.mockResolvedValue('')
  toast.mockClear()
  phone.hasFocus = true
  phone.pressed = null
  whatsapp.installed = ['com.whatsapp']
  await useAppStore.getState().confirmNotice()
})
afterEach(async () => {
  await act(async () => {
    useVideoStore.getState().changeLink('', true)
    showPart('saved')
  })
})

const press = (name: string) =>
  act(async () => {
    phone.pressed = name
    phone.send('onShortcut')
  })
const page = (name: string) => screen.findByRole('header', { name })
const status = () => useVideoStore.getState().state.status

it('gives Android the words of the bar, and the drawings of the app in the same order', async () => {
  await render(<App />)
  await page('Save a video to this phone')
  expect(phone.shortcuts).toEqual({
    paste: 'Paste',
    statuses: 'Statuses',
    downloading: 'Downloading',
  })
  for (const word of Object.values(phone.shortcuts)) expect(screen.getByText(word)).toBeTruthy()

  const main = join(__dirname, '../../../modules/grabmux-engine/android/src/main')
  const code = readFileSync(join(main, 'java/app/grabmux/engine/Shortcuts.kt'), 'utf8')
  const names = [...code.matchAll(/"(\w+)" to R\.drawable\.grabmux_(\w+)/g)]
  expect(names.map(([, name]) => name)).toEqual(Object.keys(phone.shortcuts))
  for (const [, name, file] of names) {
    const drawing = readFileSync(join(main, `res/drawable/grabmux_${file}.xml`), 'utf8')
    expect(/pathData="([^"]+)"/.exec(drawing)?.[1]).toBe(ICONS[name as 'paste'].line)
  }
  // No other app can open what notes the press.
  const manifest = readFileSync(join(main, 'AndroidManifest.xml'), 'utf8')
  const [activity] = /<activity[^>]*ShortcutActivity[^>]*>/.exec(manifest)!
  expect(activity).toContain('android:exported="false"')
})

it('opens Downloading when the app was closed, once, and Back leads to Saved', async () => {
  phone.pressed = 'downloading'
  const { unmount } = await render(<App />)
  expect(await page('Downloading')).toBeOnTheScreen()
  await act(async () => void goBack())
  expect(await page('Save a video to this phone')).toBeOnTheScreen()
  // Android made the screen again.
  await unmount()
  await render(<App />)
  expect(await page('Save a video to this phone')).toBeOnTheScreen()
})

it('opens Statuses from another page, also without the right to look into the folder', async () => {
  await render(<App />)
  await act(async () => void useAppStore.getState().openPage('settings'))
  await press('statuses')
  expect(await page('Statuses')).toBeOnTheScreen()
  expect(await screen.findByRole('button', { name: 'Choose the folder' })).toBeOnTheScreen()
  // What has a tick keeps it, also behind the settings.
  await act(async () => {
    useStatusStore.setState({ ticked: ['content://one'] })
    useAppStore.getState().openPage('settings')
  })
  await press('statuses')
  expect(await page('Statuses')).toBeOnTheScreen()
  expect(useStatusStore.getState().ticked).toEqual(['content://one'])
  await act(async () => {
    goBack()
    goBack()
  })
  expect(await page('Save a video to this phone')).toBeOnTheScreen()
})

it('reads the copied link as soon as Android allows it', async () => {
  copied.mockResolvedValue(LINK)
  phone.hasFocus = false
  await render(<App />)
  await act(async () => void useAppStore.getState().openPage('settings'))
  await press('paste')
  expect(copied).not.toHaveBeenCalled()
  await act(async () => focus.forEach((tell) => tell()))
  await waitFor(() => expect(useVideoStore.getState().link).toBe(LINK))
  expect(status()).not.toBe('empty')
  expect(useAppStore.getState().page).toBe('home')
})

it('opens the page for typing without a copied link, also from the statuses', async () => {
  await render(<App />)
  await press('statuses')
  expect(await page('Statuses')).toBeOnTheScreen()
  await press('paste')
  expect(await page('Other ways to add videos')).toBeOnTheScreen()
  expect(status()).toBe('empty')
})

it('leaves alone what is open already', async () => {
  copied.mockResolvedValue('https://www.youtube.com/watch?v=other_00001')
  await render(<App />)
  await act(async () => useVideoStore.getState().changeLink(LINK, true))
  for (const name of ['paste', 'downloading', 'statuses']) await press(name)
  expect(useVideoStore.getState().link).toBe(LINK)
  expect(status()).not.toBe('empty')
  expect(toast).toHaveBeenCalledTimes(1)
  expect(toast.mock.calls[0]?.[0]).toBe('This is still open. Close it, then press Paste.')
})

it('does what the button of a notification says', async () => {
  const kites = {
    id: 7,
    videoId: 'kites_00001',
    title: 'Kites',
    quality: { kind: 'best' },
  } as const
  const file = 'content://media/7#kites.mp4'
  const item = { ...kites, file, finishedAt: 1, durationSeconds: 60, bytes: 1 }
  jest.spyOn(grabmux, 'getHistory').mockResolvedValue([item])
  const retry = jest.spyOn(grabmux, 'retryFailed').mockResolvedValue(true)
  const watch = jest.spyOn(useWatchStore.getState(), 'open').mockReturnValue(undefined)
  await render(<App />)
  await act(async () => void useAppStore.getState().openPage('settings'))
  await press('watch 7')
  await waitFor(() => expect(watch).toHaveBeenCalledWith(item))
  expect(useAppStore.getState()).toMatchObject({ page: 'home', part: 'saved' })
  // It was taken out of the list meanwhile.
  await press('watch 8')
  expect(watch).toHaveBeenCalledTimes(1)
  await press('again 4')
  expect(retry).toHaveBeenCalledWith({ id: 4 })
  expect(await page('Downloading')).toBeOnTheScreen()
  jest.restoreAllMocks()
  await act(async () => void (await useHistoryStore.getState().load()))
})

it('ignores every other name', async () => {
  await render(<App />)
  await press('settings')
  await press(LINK)
  await press('toString')
  await press('delete 7')
  expect(await page('Save a video to this phone')).toBeOnTheScreen()
  expect(status()).toBe('empty')
})

it('begins with the first page until its notice was read', async () => {
  await grabmux.setSettings({ noticeRead: false } as never)
  useAppStore.setState({ settings: null })
  phone.pressed = 'downloading'
  await render(<App />)
  expect(await page('Save a video to this phone')).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'I understand' })).toBeOnTheScreen()
})
