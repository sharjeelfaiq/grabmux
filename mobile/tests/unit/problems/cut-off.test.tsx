import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Linking } from 'react-native'
import type { ComponentType } from 'react'
import { startBackend } from '@/backend/start-backend'
import { openDatabase } from '@/backend/open-database'
import { phoneSteps } from '@/features/problems/phone-steps'
import { words } from '@shared/ui/common/words'
import { SettingsStore } from '@shared/backend/database/settings'
import engine, { phone } from '../../native/engine'

// What goes on after the press is tested in desktop/tests/engine/cut-off.test.ts, which both apps share.
const at = Date.now() - 60 * 60_000
let App: ComponentType
beforeAll(async () => {
  // As in start.tsx.
  words.thisDevice = 'phone'
  globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
  const options = { version: '1.0.0', isRelease: false, databaseName: 'cut-off.db' }
  const before = startBackend(options).client
  await before.setSettings({ noticeRead: true })
  const { queue } = await before.addLinksToQueue({ links: ['https://youtu.be/works_00001'] })
  // As the app leaves it when Android ends it in the middle of a download.
  const work = { items: queue.items.map(({ id }) => id), single: null, by: 'unknown' as const, at }
  new SettingsStore(openDatabase('cut-off.db', engine.folders().files), '').work = work
  phone.lastEnd = { at: at + 20_000, by: 'system' }
  globalThis.grabmux = startBackend(options).client
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  App = (require('@/app') as typeof import('@/app')).App
})
const press = async (name: string) =>
  act(async () => void (await fireEvent.press(screen.getByRole('button', { name }))))

it('says that the phone stopped Grabmux, and how to prevent it', async () => {
  const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue()
  await render(<App />)
  expect(
    await screen.findByText(/^Your phone stopped Grabmux (today|yesterday) at /),
  ).toBeOnTheScreen()
  expect(screen.queryByText(/Unrestricted/)).toBeNull()
  await press('How to prevent it')
  expect(screen.getByText(/Unrestricted/)).toBeOnTheScreen()
  await press('Open settings for Grabmux')
  expect(open).toHaveBeenCalledTimes(1)
  await press('Not now')
  await waitFor(() => expect(screen.queryByText(/stopped Grabmux/)).toBeNull())
  expect((await grabmux.getQueue()).items).toMatchObject([{ state: 'waiting', isStarted: false }])
})

it('has steps for the makers that need them', () => {
  const makers = ['samsung', 'Xiaomi', 'OnePlus', 'OPPO', 'realme', 'vivo', 'HUAWEI', 'HONOR']
  for (const maker of makers) expect(phoneSteps(maker).length).toBeGreaterThan(1)
  expect(phoneSteps('Google')).toHaveLength(1)
})
