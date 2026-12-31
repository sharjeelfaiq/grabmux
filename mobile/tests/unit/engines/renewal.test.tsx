import type { EngineStatus } from '@shared/api'
import { HistoryStore } from '@shared/backend/database/history'
import { SettingsStore } from '@shared/backend/database/settings'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import type { ComponentType } from 'react'
import { RENEWAL_SCENES, RenewalWorld } from '../../../../shared/tests/engines/renewal-scenes'
import { openDatabase } from '@/backend/open-database'
import { startBackend } from '@/backend/start-backend'
import engine from '../../native/engine'
import { openTab } from '../screens'

let round = 0
let world: RenewalWorld | undefined
afterEach(() => {
  world?.renewal.close()
  jest.restoreAllMocks()
})

it.each(RENEWAL_SCENES)('$name', async ({ play }) => {
  const database = openDatabase(`renewal-${++round}.db`, engine.folders().files)
  world = new RenewalWorld(['yt-dlp'], new SettingsStore(database, ''))
  await play(world)
})

describe('on the screen', () => {
  let App: ComponentType
  const status: EngineStatus = {
    engines: [{ name: 'yt-dlp', installed: '2026.12.12', update: '2026.12.27', previous: null }],
    channel: 'stable',
    isChecking: false,
    checkedAt: 1_798_000_000_000,
    bytes: 3 * 1024 ** 2,
    renewed: [],
    isOffered: true,
    problem: null,
  }
  beforeAll(async () => {
    globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
    const database = openDatabase('renewal.db', engine.folders().files)
    const settings = new SettingsStore(database, '')
    // Nothing else is new, and something is saved already.
    settings.guide = { ...settings.guide, seen: '1.2.0' }
    const kites = { id: 'kites_00001', title: 'Kites', durationSeconds: 60 }
    new HistoryStore(database).add(kites, { kind: 'best' }, 'a://1')
    const options = { version: '1.2.0', isRelease: false, databaseName: 'renewal.db' }
    globalThis.grabmux = startBackend(options).client
    await grabmux.setSettings({ noticeRead: true })
    App = jest.requireActual<typeof import('@/app')>('@/app').App
  })
  const press = (name: string | RegExp) =>
    act(async () => void (await fireEvent.press(screen.getByRole('button', { name }))))
  const LINE = 'There is a new version of the download engine.'

  it('asks once above the saved videos, and remembers a yes', async () => {
    jest.spyOn(grabmux, 'getEngines').mockResolvedValue(status)
    await render(<App />)
    expect(screen.queryByText(LINE)).toBeNull()
    await openTab(/^Downloading/)
    await openTab(/^Saved/)
    await waitFor(() => expect(screen.getByText(LINE)).toBeOnTheScreen())
    expect((await grabmux.getSettings()).renewalOffered).toBe(true)
    await press('Always do this')
    await waitFor(() => expect(screen.queryByText(LINE)).toBeNull())
    expect((await grabmux.getSettings()).renewsItself).toBe(true)
  })

  it.each([
    ['Try again', true],
    ['Close', false],
  ])('asks whether failed videos are tried again, and hears "%s"', async (name, isWanted) => {
    jest.spyOn(grabmux, 'getEngines').mockResolvedValue({ ...status, isOffered: false })
    const count = jest.spyOn(grabmux, 'countFailedAgain').mockResolvedValue(2)
    const answer = jest.spyOn(grabmux, 'tryFailedAgain').mockResolvedValue(null)
    const question = '2 videos failed before this update. Try them again?'
    await render(<App />)
    await openTab(/^Downloading/)
    await openTab(/^Saved/)
    await waitFor(() => expect(screen.getByText(question)).toBeOnTheScreen())
    count.mockResolvedValue(0)
    await press(name)
    await waitFor(() => expect(screen.queryByText(question)).toBeNull())
    expect(answer.mock.calls).toEqual([[{ isWanted }]])
  })

  it('has the switch in Settings, and says what happened without the user', async () => {
    await grabmux.setSettings({ renewsItself: false })
    const at = new Date(2026, 11, 27, 12).getTime()
    const renewed = [{ name: 'yt-dlp' as const, version: '2026.12.27', at, isBad: true }]
    jest.spyOn(grabmux, 'getEngines').mockResolvedValue({ ...status, renewed })
    jest.spyOn(grabmux, 'checkEngines').mockResolvedValue({ ...status, renewed })
    await render(<App />)
    await openTab(/^Saved/)
    await press('Settings')
    await press(/^Updates and versions/)
    expect(
      await screen.findByText(
        'Grabmux then renews yt-dlp, the program that downloads, without asking, and tries failed videos once more. This loads up to 3.0 MB each time. Grabmux itself still asks before each update.',
      ),
    ).toBeOnTheScreen()
    expect(
      screen.getByText('Version 2026.12.27 did not work here, so the one before stays.'),
    ).toBeOnTheScreen()
    const control = screen.getByRole('switch', { name: 'Keep downloads working by itself' })
    await act(async () => void (await fireEvent.press(control)))
    await waitFor(async () => expect((await grabmux.getSettings()).renewsItself).toBe(true))
  })
})
