import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { HistoryStore } from '@shared/backend/database/history'
import { SettingsStore } from '@shared/backend/database/settings'
import type { GuideState } from '@shared/backend/guide/guide-state'
import type { ComponentType } from 'react'
import { Linking } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import { openDatabase } from '@/backend/open-database'
import engine from '../../native/engine'
import { openTab } from '../screens'

// The real screens and storage.
const DATABASE = 'guide.db'
const best = { kind: 'best' } as const

let App: ComponentType
let settings: SettingsStore
let useGuideStore: (typeof import('@shared/ui/guide/guide-store'))['useGuideStore']
let useAppStore: (typeof import('@shared/ui/app/app-store'))['useAppStore']
beforeAll(async () => {
  globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
  const database = openDatabase(DATABASE, engine.folders().files)
  const history = new HistoryStore(database)
  settings = new SettingsStore(database, '')
  for (let i = 0; i < 3; i++) {
    history.add(
      { id: `kites_0000${i}`, title: `Kites ${i}`, durationSeconds: 60 },
      best,
      `a://${i}`,
    )
  }
  globalThis.grabmux = startBackend({
    version: '1.2.0',
    isRelease: true,
    databaseName: DATABASE,
  }).client
  await grabmux.setSettings({ noticeRead: true })
  App = jest.requireActual<typeof import('@/app')>('@/app').App
  useGuideStore = jest.requireActual<typeof import('@shared/ui/guide/guide-store')>(
    '@shared/ui/guide/guide-store',
  ).useGuideStore
  useAppStore = jest.requireActual<typeof import('@shared/ui/app/app-store')>(
    '@shared/ui/app/app-store',
  ).useAppStore
})

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const press = (name: string | RegExp) => act(async () => void (await fireEvent.press(button(name))))
const remember = (state: Partial<GuideState>) =>
  (settings.guide = { ...settings.guide, seen: '1.2.0', ...state })
/** Opens Saved anew, which is the only moment for a hint. */
async function comeBack() {
  await openTab(/^Downloading/)
  await openTab(/^Saved/)
}

it('says once what the update brought, with the new functions first', async () => {
  settings.guide = { ...settings.guide, seen: '1.1.0' }
  await render(<App />)
  await waitFor(() => expect(screen.getByText(/^New in this version: /)).toBeOnTheScreen())
  await press('Show what is new')
  expect(screen.getAllByRole('header').map((one) => one.props.children)).toContain(
    'What Grabmux can do',
  )
  expect(screen.getByText('New in this version')).toBeOnTheScreen()
  await press('Back')
  await waitFor(() => expect(button('More: Kites 0')).toBeOnTheScreen())
  expect(screen.queryByText(/^New in this version/)).toBeNull()
  expect(settings.guide.seen).toBe('1.2.0')
})

it('finds a function, and opens its line in Settings', async () => {
  remember({})
  await render(<App />)
  await waitFor(() => expect(button('Settings')).toBeOnTheScreen())
  await press('Settings')
  await press('What Grabmux can do')
  await fireEvent.changeText(screen.getByLabelText('Search the functions'), 'dark mode')
  expect(screen.queryByRole('button', { name: /^Follow a channel/ })).toBeNull()
  await press(/^Theme\. /)
  expect(screen.getByText('In Settings, under App.')).toBeOnTheScreen()
  await press('Open in Settings')
  expect(useAppStore.getState()).toMatchObject({ page: 'settings', settingsLine: 'Theme' })
  // The choices are there at once.
  expect(screen.getByText('Dark')).toBeOnTheScreen()
  await act(() => useAppStore.getState().openPage('home'))
})

it('leads to the list from the empty search, and back to it', async () => {
  await render(<App />)
  await waitFor(() => expect(button('Search')).toBeOnTheScreen())
  await press('Search')
  await press('What Grabmux can do')
  await press(/^WhatsApp statuses\. /)
  expect(screen.getByText('Watch a status in WhatsApp first.')).toBeOnTheScreen()
  await press('Back')
  expect(screen.getByLabelText('Video link')).toBeOnTheScreen()
  await press('Back')
})

it('opens the help with nothing added', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue()
  await render(<App />)
  await act(() => useGuideStore.getState().show('settings', 'theme'))
  await press('How it works, in your browser')
  expect(open).toHaveBeenLastCalledWith('https://grabmux.app/help')
  await act(() => useAppStore.getState().openPage('home'))
})

it('shows a hint only when Saved opens, and never again after Close', async () => {
  remember({ pastes: 3 })
  await render(<App />)
  await waitFor(() => expect(button('More: Kites 0')).toBeOnTheScreen())
  const text = 'In YouTube and other apps, press Share and choose Grabmux. No copying needed.'
  await act(() => useGuideStore.getState().look())
  // The user looks at the page, so nothing on it moves.
  expect(screen.queryByText(text)).toBeNull()
  await comeBack()
  expect(screen.getByText(text)).toBeOnTheScreen()
  await waitFor(() => expect(settings.guide.days.share).toHaveLength(1))
  await press('Close')
  expect(screen.queryByText(text)).toBeNull()
  await waitFor(() => expect(settings.guide.ended).toContain('share'))
  await act(() => useGuideStore.getState().look())
  await comeBack()
  expect(screen.queryByText(text)).toBeNull()
})

it('unfolds the touches when the hint about them is pressed', async () => {
  remember({ hasWatched: true, days: {}, ended: ['share'] })
  await render(<App />)
  await waitFor(() => expect(button('More: Kites 0')).toBeOnTheScreen())
  await act(() => useGuideStore.getState().look())
  await comeBack()
  await press('All touches')
  expect(screen.getByLabelText('Touches')).toBeOnTheScreen()
  await waitFor(() => expect(settings.guide.ended).toContain('watch'))
  await press('Back')
  expect(button('More: Kites 0')).toBeOnTheScreen()
})
