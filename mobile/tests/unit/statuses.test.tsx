import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  unlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import type { ComponentType } from 'react'
import { AppState, BackHandler } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import { phone } from '../native/engine'
import { whatsapp } from '../native/statuses'

// The real screen with the real history. WhatsApp's folder is a made-up one on this computer.
const FOLDER = join(phone.root, 'statuses')
const BUSINESS = join(phone.root, 'business')
const SAVED = join(phone.downloads, 'Grabmux')
const TIME = new Date(2026, 11, 25, 18, 4)

let App: ComponentType
let goBack: () => unknown
let comeBack: () => unknown

/** The later ones are newer. */
function put(folder: string, name: string, minutes = 0) {
  mkdirSync(folder, { recursive: true })
  const time = new Date(TIME.getTime() + minutes * 60_000)
  writeFileSync(join(folder, name), `content of ${name}`)
  utimesSync(join(folder, name), time, time)
}

beforeAll(() => {
  globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
  /* eslint-disable @typescript-eslint/no-require-imports */
  // As on a phone, where this is loaded first. Nothing in it may need the backend already.
  require('@/start')
  const { setSaveStatus } = require('@/store/save-status') as typeof import('@/store/save-status')
  const started = startBackend({ version: '1.0.0', isRelease: false, databaseName: 'status.db' })
  globalThis.grabmux = started.client
  setSaveStatus(started.saveStatus)
  App = (require('@/app') as typeof import('@/app')).App
  /* eslint-enable @typescript-eslint/no-require-imports */
  put(FOLDER, 'photo.jpg')
  put(FOLDER, 'video.mp4', 5)
  put(FOLDER, 'voice.opus', 6)
  put(FOLDER, '.nomedia', 7)
  put(BUSINESS, 'offer.jpg')
})
beforeEach(async () => {
  whatsapp.installed = ['com.whatsapp']
  whatsapp.folders.clear()
  whatsapp.picks = []
  whatsapp.asked = []
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_name, listener) => {
    goBack = listener as () => unknown
    return { remove: () => undefined }
  })
  jest.spyOn(AppState, 'addEventListener').mockImplementation((name, listener) => {
    // The first page also listens. The page with the statuses is the last one that asks.
    if (name === 'focus') comeBack = listener as () => unknown
    return { remove: () => undefined }
  })
})
afterEach(() => act(async () => void goBack()))

const press = (name: string | RegExp, role = 'button') =>
  act(async () => void (await fireEvent.press(screen.getByRole(role as 'button', { name }))))
async function open() {
  await render(<App />)
  await waitFor(() => expect(screen.getByRole('tab', { name: 'WhatsApp Status' })).toBeTruthy())
  await press('WhatsApp Status', 'tab')
  await waitFor(() => expect(screen.queryByText('Looking for statuses...')).toBeNull())
}
const names = () =>
  screen
    .queryAllByRole('checkbox')
    .map((tile) => String((tile.props as { accessibilityLabel: string }).accessibilityLabel))
const history = async () =>
  (await grabmux.getHistory()).filter(({ title }) => title.includes('Status'))

it('has no button for it on a phone without WhatsApp', async () => {
  whatsapp.installed = []
  await render(<App />)
  expect(await screen.findByRole('tab', { name: 'Saved' })).toBeOnTheScreen()
  expect(screen.queryByRole('tab', { name: 'WhatsApp Status' })).toBeNull()
})

it('asks once for the folder, and explains what it does with it', async () => {
  whatsapp.picks = [null, false, FOLDER, false]
  await open()
  expect(screen.getByText(/needs your permission/)).toBeOnTheScreen()
  expect(screen.getByText(/changes nothing in the folder and sends nothing/)).toBeOnTheScreen()
  expect(screen.getByText(/only text or a voice message/)).toBeOnTheScreen()
  await press('Choose the folder')
  expect(screen.queryByRole('alert')).toBeNull()
  await press('Choose the folder')
  expect(screen.getByRole('alert')).toHaveTextContent(/This was not the folder of WhatsApp/)
  await press('Choose the folder')
  expect(names()).toHaveLength(2)
  expect(whatsapp.asked).toEqual(['com.whatsapp', 'com.whatsapp', 'com.whatsapp'])
  // Back in the app, the folder is read again.
  whatsapp.folders.set('com.whatsapp', 'missing')
  await act(async () => void (await comeBack()))
  expect(screen.getByText(/No folder with statuses was found/)).toBeOnTheScreen()
  // A folder that could not be read is not called missing.
  whatsapp.folders.set('com.whatsapp', 'failed')
  await press('Look again')
  expect(await screen.findByText('The folder of WhatsApp could not be read.')).toBeOnTheScreen()
  expect(screen.queryByText(/No folder with statuses was found/)).toBeNull()
  await press('Choose the folder again')
  expect(screen.getByRole('alert')).toHaveTextContent(/This was not the folder of WhatsApp/)
  whatsapp.folders.set('com.whatsapp', FOLDER)
  await act(async () => void goBack())
  await press('WhatsApp Status', 'tab')
  await waitFor(() => expect(names()).toHaveLength(2))
})

it('shows photos and videos with the newest first, and nothing else', async () => {
  whatsapp.folders.set('com.whatsapp', FOLDER)
  await open()
  expect(names().map((name) => name.split(',')[0])).toEqual(['Video', 'Photo'])
})

it.each([
  ['taken-back', /may no longer look into the folder/],
  ['missing', /No folder with statuses was found/],
  [join(phone.root, 'empty'), /There is nothing here yet/],
])('has its own message for a folder that is %s', async (state, message) => {
  mkdirSync(join(phone.root, 'empty'), { recursive: true })
  whatsapp.folders.set('com.whatsapp', state)
  await open()
  expect(screen.getByText(message)).toBeOnTheScreen()
  expect(names()).toEqual([])
})

it('says that WhatsApp is gone when it was removed in the meantime', async () => {
  await render(<App />)
  await waitFor(() => expect(screen.getByRole('tab', { name: 'WhatsApp Status' })).toBeTruthy())
  whatsapp.installed = []
  await press('WhatsApp Status', 'tab')
  expect(await screen.findByText(/WhatsApp is not on this phone/)).toBeOnTheScreen()
})

it('has WhatsApp Business beside it, with a folder of its own', async () => {
  whatsapp.installed = ['com.whatsapp', 'com.whatsapp.w4b']
  whatsapp.folders.set('com.whatsapp', FOLDER)
  whatsapp.picks = [BUSINESS]
  await open()
  await press('WhatsApp Business', 'radio')
  await waitFor(() => expect(screen.getByText(/the folder of WhatsApp Business/)).toBeTruthy())
  await press('Choose the folder')
  expect(names()).toHaveLength(1)
  expect(whatsapp.asked).toEqual(['com.whatsapp.w4b'])
  await press('WhatsApp', 'radio')
  await waitFor(() => expect(names()).toHaveLength(2))
})

it('saves those with a tick unchanged, marks them, and keeps no link and no person', async () => {
  whatsapp.folders.set('com.whatsapp', FOLDER)
  await open()
  expect(screen.queryByRole('button', { name: /^Save \d/ })).toBeNull()
  await press(/^Video/, 'checkbox')
  expect(screen.getByText('1 chosen')).toBeOnTheScreen()
  expect(screen.getByText(/Ask the person who posted it/)).toBeOnTheScreen()
  await press(/^Photo/, 'checkbox')
  await press('Save 2')
  expect(await screen.findByText('Saved 2 files. They are under Saved.')).toBeOnTheScreen()
  await waitFor(() => expect(names().every((name) => name.endsWith(', saved'))).toBe(true))
  expect(readdirSync(SAVED).sort()).toEqual([
    'WhatsApp Status 2026-12-25 18.04.jpg',
    'WhatsApp Status 2026-12-25 18.09.mp4',
  ])
  for (const name of ['photo.jpg', 'video.mp4']) {
    expect(readFileSync(join(FOLDER, name), 'utf8')).toBe(`content of ${name}`)
  }
  expect(readFileSync(join(SAVED, 'WhatsApp Status 2026-12-25 18.04.jpg'), 'utf8')).toBe(
    'content of photo.jpg',
  )
  expect(await grabmux.getPicture({ videoId: 'status:photo.jpg' })).toMatch(/^data:image\/jpeg/)

  await act(async () => void goBack())
  await press('Photos')
  await act(
    async () =>
      void (await fireEvent.press(screen.getByRole('button', { name: /^More: WhatsApp Status/ }))),
  )
  expect(screen.getByRole('button', { name: /^Share: / })).toBeOnTheScreen()
  expect(screen.queryByRole('button', { name: /^Copy link/ })).toBeNull()
  expect(screen.queryByRole('button', { name: /^Download again/ })).toBeNull()
  await act(async () => void goBack())
})

it('never overwrites a file, also when the same status is saved again', async () => {
  whatsapp.folders.set('com.whatsapp', FOLDER)
  mkdirSync(SAVED, { recursive: true })
  const first = join(SAVED, 'WhatsApp Status 2026-12-25 18.04.jpg')
  writeFileSync(first, 'saved before')
  await open()
  await press(/^Photo/, 'checkbox')
  await press('Save 1')
  expect(await screen.findByText('Saved 1 file. It is under Saved.')).toBeOnTheScreen()
  expect(readdirSync(SAVED)).toContain('WhatsApp Status 2026-12-25 18.04 (1).jpg')
  expect(readFileSync(first, 'utf8')).toBe('saved before')
})

it('explains a status that has disappeared, and saves the others', async () => {
  put(FOLDER, 'gone.jpg', 10)
  whatsapp.folders.set('com.whatsapp', FOLDER)
  await open()
  const before = (await history()).length
  await act(async () => {
    for (const tile of screen.getAllByRole('checkbox').slice(0, 2)) await fireEvent.press(tile)
  })
  unlinkSync(join(FOLDER, 'gone.jpg'))
  await press('Save 2')
  expect(await screen.findByRole('alert')).toHaveTextContent(/not there any more/)
  expect(screen.getByText('Saved 1 file. It is under Saved.')).toBeOnTheScreen()
  expect(names()).toHaveLength(2)
  expect(await history()).toHaveLength(before + 1)
})

it.each([
  ['ENOSPC: no space left on device', /The phone is full/],
  ['EACCES: the folder cannot be used', /save folder was not found/],
  ['EIO: the copy is not complete', /could not be copied/],
])('explains %s, and adds nothing to the history', async (reason, message) => {
  whatsapp.folders.set('com.whatsapp', FOLDER)
  await open()
  const before = (await history()).length
  phone.savingFails = reason
  await press(/^Photo/, 'checkbox')
  await press('Save 1')
  expect(await screen.findByRole('alert')).toHaveTextContent(message)
  phone.savingFails = null
  expect(await history()).toHaveLength(before)
  // It keeps its tick, to try again.
  expect(screen.getByRole('button', { name: 'Save 1' })).toBeEnabled()
})
