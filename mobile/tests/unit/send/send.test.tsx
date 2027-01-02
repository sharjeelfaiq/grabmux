import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ComponentType } from 'react'
import { DeviceStore } from '@shared/backend/database/devices'
import { HistoryStore } from '@shared/backend/database/history'
import { PictureStore } from '@shared/backend/database/pictures'
import { SettingsStore } from '@shared/backend/database/settings'
import { ListeningSide } from '@shared/backend/send/listening-side'
import { openDatabase } from '@/backend/open-database'
import { DOWNLOADS } from '@/platform/saving'
import { start } from '@/start'
import native, { network } from '../../native/sending'
import engine, { phone } from '../../native/engine'
import { openTab } from '../screens'

// The real screen and storage of the phone, and the real side of the PC. The network between them has
// its tests in desktop/tests/unit/send/.
const DATABASE = 'send.db'
const PIN = 'd'.repeat(64)

let App: ComponentType
let mine: HistoryStore
const theirs = new HistoryStore(openDatabase('pc.db', engine.folders().files))
beforeAll(async () => {
  globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
  const file = join(phone.root, 'mine.mp4')
  writeFileSync(file, 'a video of the phone')
  const { uri, name } = await engine.saveVideo(file, null, null, 'Mine.mp4')
  const quality = { kind: 'compatible' } as const
  mine = new HistoryStore(openDatabase(DATABASE, engine.folders().files))
  const title = 'Kites on the phone'
  mine.add({ id: 'kites_00001', title, durationSeconds: 5 }, quality, `${uri}#${name}`)

  const database = openDatabase('pc.db', engine.folders().files)
  const folder = join(phone.root, 'pc')
  mkdirSync(folder)
  writeFileSync(join(folder, 'theirs'), 'a video of the PC')
  const pcFile = await engine.saveVideo(join(folder, 'theirs'), null, null, 'Theirs.mkv')
  const boats = { id: 'boats_00001', title: 'Boats on the PC', durationSeconds: 7 }
  theirs.add(boats, { kind: 'best' }, `${pcFile.uri}#${pcFile.name}`)
  network.pc = new ListeningSide(
    {
      history: theirs,
      pictures: new PictureStore(database, () => Promise.resolve(null)),
      settings: new SettingsStore(database, DOWNLOADS),
      texts: { description: () => 'Boats in the harbour', putDescription: () => undefined },
      devices: new DeviceStore(database),
      ...{ ownFolders: [], name: 'Desk', kind: 'pc', sumOf: native.sum },
      ...{ keepAwake: () => undefined, changed: () => undefined },
    },
    () => Promise.resolve({ hosts: [network.host], port: 47_653, pin: PIN, close: async () => {} }),
  )
  start({ databaseName: DATABASE })
  await grabmux.setSettings({ noticeRead: true })
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  App = (require('@/app') as typeof import('@/app')).App
})
afterEach(async () => {
  await network.pc!.close()
  await grabmux.closeSending()
})

const press = async (name: string) => {
  const [button] = (await screen.findAllByRole('button', { name })).slice(-1)
  await act(async () => void (await fireEvent.press(button!)))
}

it('reads the code of the PC, compares the number and exchanges videos', async () => {
  const pc = network.pc!
  const { address } = await pc.open({ ids: [theirs.list()[0]!.id] })
  await render(<App />)
  await openTab('Saved')
  await press('More: Kites on the phone')
  await press('Send to PC: Kites on the phone')
  expect(await screen.findByRole('checkbox', { name: 'Kites on the phone' })).toBeChecked()
  await press('Send 1 video')
  expect(await screen.findByText(/Point the camera of this phone at the code/)).toBeOnTheScreen()
  // The camera opens the address, and Android gives it to the app.
  await act(async () => void phone.send('onOpened', { text: address }))
  expect(await screen.findByText('Connect to this device?')).toBeOnTheScreen()
  expect(screen.getByText(/^Its address in your network is 192\.168\.0\.1\./)).toBeOnTheScreen()
  expect(pc.state.step).toBe('code')
  await press('Connect')
  await screen.findByText('Does Desk show the same number?', {}, { timeout: 5000 })
  expect(screen.getByText(pc.state.digits!)).toBeOnTheScreen()
  pc.answer(true)
  await press('Yes, the same')
  expect(
    await screen.findByText('Desk wants to send you 1 video', {}, { timeout: 5000 }),
  ).toBeOnTheScreen()
  expect(screen.getByText('Boats on the PC')).toBeOnTheScreen()
  expect(screen.getByText(/^\d.* are free on this phone\.$/)).toBeOnTheScreen()
  await waitFor(() => expect(pc.state.step).toBe('ask'))
  pc.answer(true)
  await press('Save 1 video')
  expect(
    await screen.findByText(
      '1 video sent. 1 video received, now under Saved.',
      {},
      { timeout: 9000 },
    ),
  ).toBeOnTheScreen()
  const [got] = mine.list()
  expect(got).toMatchObject({ videoId: 'boats_00001', durationSeconds: 7 })
  expect(readFileSync(phone.pathOf(got!.file.split('#')[0]!), 'utf8')).toBe('a video of the PC')
  expect(theirs.list()[0]).toMatchObject({ videoId: 'kites_00001' })
  await press('Close')
  expect(await screen.findByText('Boats on the PC')).toBeOnTheScreen()
}, 30_000)

it('finds the PC again without the code, and forgets it in Settings', async () => {
  await render(<App />)
  await openTab('Saved')
  await press('More: All saved videos')
  await press('Send to PC')
  await press('Only receive')
  await screen.findByText(/Point the camera of this phone at the code/)
  const pc = network.pc!
  await act(async () => void (await pc.open({ ids: [] })))
  await screen.findByText(/two devices know each other/, {}, { timeout: 9000 })
  await press('Close')
  expect(await grabmux.getDevices()).toMatchObject([{ name: 'Desk' }])
  expect(await grabmux.forgetDevice({ id: PIN })).toEqual([])
}, 30_000)

it('says that a code of a newer version needs an update, and takes it for no video', async () => {
  await render(<App />)
  const text = `https://grabmux.app/connect#v2/192.168.0.1/${PIN}`
  await act(async () => void phone.send('onOpened', { text }))
  expect(await screen.findByText(/^Grabmux cannot read this code\. Update/)).toBeOnTheScreen()
})

it('says what is wrong when the PC is in another network', async () => {
  await render(<App />)
  network.host = '10.0.0.7'
  await act(
    async () => void phone.send('onOpened', { text: `grabmux://connect/192.168.0.1/47653/${PIN}` }),
  )
  await press('Connect')
  expect(
    await screen.findByText(
      /The other device does not answer\. Use the same Wi-Fi/,
      {},
      { timeout: 15_000 },
    ),
  ).toBeOnTheScreen()
}, 30_000)
