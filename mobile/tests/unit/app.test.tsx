import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import type { ComponentType } from 'react'
import { BackHandler, StyleSheet } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import { setUseDownloads } from '@/store/save-folder'
import { phone, savedPath } from '../native/engine'
import { serveVideo, type LocalVideo } from './helpers'

// The real screens with the real backend. Only Android and YouTube are played by this computer.
const LINK = 'https://youtu.be/localvid_01'
const withEngine = phone.hasEngine ? describe : describe.skip
const SLOW = { timeout: 20_000 }

let video: LocalVideo
let started: ReturnType<typeof startBackend>
let App: ComponentType
let goBack: () => unknown

beforeAll(async () => {
  video = await serveVideo()
  started = startBackend({
    version: '1.0.0',
    isRelease: false,
    databaseName: 'app.db',
    changePrograms: video.changePrograms,
  })
  globalThis.grabmux = started.client
  setUseDownloads(started.useDownloads)
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  App = (require('@/app') as typeof import('@/app')).App
})
afterAll(() => {
  video.server.closeAllConnections()
  video.server.close()
})
beforeEach(async () => {
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_name, listener) => {
    goBack = listener as () => unknown
    return { remove: () => undefined }
  })
  await render(<App />)
  await openPage('Download')
})

const press = async (name: string | RegExp, role = 'button') =>
  act(async () => void (await fireEvent.press(screen.getByRole(role as 'button', { name }))))
const openPage = (name: string | RegExp) => press(name, 'tab')

it('starts with the link field, the folder and the notice, until it is confirmed', async () => {
  expect(screen.getByRole('header', { name: /Save a YouTube video or Short/ })).toBeOnTheScreen()
  expect(screen.getByLabelText('YouTube link')).toBeOnTheScreen()
  expect(await screen.findByText('Downloads/Grabmux')).toBeOnTheScreen()
  await press('I understand')
  await waitFor(() => expect(screen.queryByText(/Copyright and YouTube/)).toBeNull())
})

it('explains a wrong link beside the field', async () => {
  await act(
    async () =>
      void (await fireEvent.changeText(
        screen.getByLabelText('YouTube link'),
        'https://example.com/video',
      )),
  )
  expect(await screen.findByRole('alert')).toHaveTextContent(/YouTube/)
  await act(
    async () => void (await fireEvent.changeText(screen.getByLabelText('YouTube link'), '')),
  )
})

it('goes back one step at a time, and leaves the app only from the first page', async () => {
  await openPage('Settings')
  await press('About and licences')
  if (phone.hasEngine) {
    expect(await screen.findByText(/^yt-dlp \d/)).toBeOnTheScreen()
    expect(screen.getByText(/^QuickJS \d/)).toBeOnTheScreen()
  }
  await act(async () => void goBack())
  expect(screen.getByRole('header', { name: 'Settings' })).toBeOnTheScreen()
  await act(async () => void goBack())
  expect(screen.getByLabelText('YouTube link')).toBeOnTheScreen()
  expect(goBack()).toBe(false)
})

it('gives every control a name for screen readers and enough room for a finger', async () => {
  await openPage('Settings')
  await screen.findByText(/^yt-dlp /)
  for (const page of ['Settings', 'Queue', 'History', 'Download']) {
    await openPage(page)
    const controls = (['button', 'tab', 'radio', 'combobox'] as const).flatMap((role) =>
      screen.queryAllByRole(role),
    )
    expect(controls.length).toBeGreaterThan(4)
    for (const control of controls) {
      const { accessibilityLabel } = control.props as { accessibilityLabel?: string }
      expect(accessibilityLabel || within(control).getAllByText(/./).length).toBeTruthy()
      expect(StyleSheet.flatten(control.props.style as object)).toMatchObject({
        minHeight: expect.any(Number),
      })
      const { minHeight } = StyleSheet.flatten(control.props.style as object) as {
        minHeight: number
      }
      expect(minHeight).toBeGreaterThanOrEqual(48)
    }
  }
})

it('keeps what is chosen in Settings', async () => {
  await openPage('Settings')
  expect(screen.getByLabelText('Default quality: Plays anywhere')).toBeOnTheScreen()
  await press('MKV', 'radio')
  await press('Dark', 'radio')
  await waitFor(async () =>
    expect(await grabmux.getSettings()).toMatchObject({ defaultContainer: 'mkv', theme: 'dark' }),
  )
  await press('MP4', 'radio')
  await press('Same as the phone', 'radio')
})

it('uses a folder that the user chose, and goes back to Downloads', async () => {
  phone.folders.set('content://tree/card', { path: '/tmp', name: 'Card/Videos', freeBytes: 9e9 })
  phone.picks.push('content://tree/card')
  await openPage('Settings')
  await press('Change folder')
  expect(await screen.findByText('Card/Videos')).toBeOnTheScreen()
  await press('Use Downloads')
  expect(await screen.findByText('Downloads/Grabmux')).toBeOnTheScreen()
})

withEngine('with a video', () => {
  it('shows it, saves it, lists it and shares it', async () => {
    await act(
      async () => void (await fireEvent.changeText(screen.getByLabelText('YouTube link'), LINK)),
    )
    expect(await screen.findByText('Local: clip', {}, SLOW)).toBeOnTheScreen()
    expect(screen.getByRole('radio', { name: /^Plays anywhere/ })).toBeChecked()

    await press('Download')
    expect(await screen.findByText('Saved and checked', {}, SLOW)).toBeOnTheScreen()
    await press('Share')
    expect(phone.shared.at(-1)).toMatch(/video\/mp4$/)
    await press('Open file')
    expect(phone.opened.at(-1)).toMatch(/video\/mp4$/)

    await openPage('History')
    expect(await screen.findByLabelText('Open file: Local: clip')).toBeOnTheScreen()
    const [saved] = await grabmux.getHistory()
    expect(savedPath(saved!.file)).toMatch(/\.mp4$/)
    await press('Clear history')
    await press('Keep history')
    expect(screen.getByLabelText('Open file: Local: clip')).toBeOnTheScreen()
  }, 60_000)

  it('saves a video with the usual quality before its details are there', async () => {
    await press('Save another video')
    await act(
      async () => void (await fireEvent.changeText(screen.getByLabelText('YouTube link'), LINK)),
    )
    expect(await screen.findByText(/usual quality from Settings: Plays anywhere/)).toBeOnTheScreen()
    await press('Save now')
    expect(await screen.findByRole('header', { name: 'Queue' })).toBeOnTheScreen()
    expect(await screen.findByText('saved and checked', {}, SLOW)).toBeOnTheScreen()
    await press('Remove: Local: clip')
    await openPage('Download')
    expect(screen.getByLabelText('YouTube link').props['value']).toBe('')
  }, 60_000)

  it('puts several links in the queue and saves them one after the other', async () => {
    await act(
      async () =>
        void (await fireEvent.changeText(
          screen.getByLabelText('YouTube link'),
          `${LINK} https://youtu.be/localvid_02`,
        )),
    )
    await press('Add 2 videos to queue')
    await openPage(/^Queue \(2\)/)
    await press(/^Remove: .*localvid_02$/)
    await press('Start queue')
    expect(await screen.findByText('saved and checked', {}, SLOW)).toBeOnTheScreen()
  }, 60_000)
})
