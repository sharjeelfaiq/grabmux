import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import type { DetailsReply, EngineChannel, EngineStatus } from '@shared/api'
import * as Clipboard from 'expo-clipboard'
import { readFileSync, writeFileSync } from 'node:fs'
import type { ComponentType } from 'react'
import { AppState, BackHandler, StyleSheet } from 'react-native'
import { REPORT_PAGE } from '@shared/app-info'
import { reportWords } from '@shared/reports'
import { SITES } from '@shared/sites'
import { useOutageStore } from '@shared/ui/outage-store'
import { useVideoStore } from '@shared/ui/video-store'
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
/** Android lets Grabmux see what was copied from this moment on. */
let comeToFront: () => void

/** What GitHub would answer. These tests ask the internet for nothing. */
const notice = {
  id: '2026-12-25-youtube',
  site: 'YouTube',
  fails: 'Many videos cannot be read.',
  since: new Date().toISOString().slice(0, 10),
  until: new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
  fixedIn: { windows: null, android: '1.0.1', engine: null },
  failures: ['extraction'],
}
const asked: string[] = []
const NOTICE = 'https://raw.githubusercontent.com/sharjeelfaiq/grabmux/main/notice.json'

beforeAll(async () => {
  globalThis.fetch = (address) => {
    asked.push(String(address))
    if (address !== NOTICE) return Promise.reject(new Error('No internet in tests'))
    return Promise.resolve(new Response(JSON.stringify({ version: 1, notice })))
  }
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
  jest.spyOn(AppState, 'addEventListener').mockImplementation((name, listener) => {
    if (name === 'focus') comeToFront = () => listener('active')
    return { remove: () => undefined }
  })
  await render(<App />)
  await openPage('Download')
})

const press = async (name: string | RegExp, role = 'button') =>
  act(async () => void (await fireEvent.press(screen.getByRole(role as 'button', { name }))))
const openPage = (name: string | RegExp) => press(name, 'tab')

it('starts with the link field, the folder and the notice, until it is confirmed', async () => {
  expect(screen.getByRole('header', { name: /Save a video to this phone/ })).toBeOnTheScreen()
  expect(screen.getByLabelText('Video link')).toBeOnTheScreen()
  expect(await screen.findByText('Downloads/Grabmux')).toBeOnTheScreen()
  // Before that, what was copied is left alone.
  phone.copied = 'some words'
  await act(async () => comeToFront())
  expect(phone.copied).toBe('some words')
  await press('I understand')
  await waitFor(() => expect(phone.copied).toBeNull())
  await waitFor(() => expect(screen.queryByText(/Copyright and YouTube/)).toBeNull())
})

/** The user copies something in another app and opens Grabmux again. */
const copy = async (text: string) => {
  phone.copied = text
  await act(async () => comeToFront())
  await act(async () => void (await new Promise((done) => setTimeout(done, 50))))
}
const field = () => screen.getByLabelText('Video link')

it('fills in a video link that was copied, once, and does not download it', async () => {
  await copy('some other words')
  expect(field()).toHaveDisplayValue('')
  await openPage('Settings')
  await copy('https://youtu.be/localvid_01?si=abc')
  expect(field()).toHaveDisplayValue('https://www.youtube.com/watch?v=localvid_01')
  expect(screen.getByText(/the link that you copied/)).toBeOnTheScreen()
  expect(await grabmux.getQueue()).toMatchObject({ items: [], isRunning: false })
  expect(phone.isWorking).toBe(false)

  // It never replaces what is in the field.
  await copy('https://youtu.be/othervid_01')
  expect(field()).toHaveDisplayValue('https://www.youtube.com/watch?v=localvid_01')
  await act(async () => void (await fireEvent.changeText(field(), '')))
  expect(screen.queryByText(/the link that you copied/)).toBeNull()
  phone.copied = null
})

it('does not even look at what was copied when that is switched off', async () => {
  await openPage('Settings')
  await act(
    async () =>
      void (await fireEvent.press(
        within(screen.getByLabelText('Copied links')).getByRole('radio', { name: 'Off' }),
      )),
  )
  await waitFor(async () =>
    expect(await grabmux.getSettings()).toMatchObject({ copiedLinks: 'off' }),
  )
  await openPage('Download')
  await copy('https://youtu.be/othervid_01')
  expect(field()).toHaveDisplayValue('')
  expect(phone.copied).toBe('https://youtu.be/othervid_01')
  phone.copied = null
  await act(async () => void (await grabmux.setSettings({ copiedLinks: 'fill' })))
})

it('explains a wrong link beside the field', async () => {
  await act(
    async () =>
      void (await fireEvent.changeText(
        screen.getByLabelText('Video link'),
        'https://example.com/video',
      )),
  )
  expect(await screen.findByRole('alert')).toHaveTextContent(/YouTube/)
  await act(async () => void (await fireEvent.changeText(screen.getByLabelText('Video link'), '')))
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
  expect(screen.getByLabelText('Video link')).toBeOnTheScreen()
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

describe('previews of yt-dlp', () => {
  const PREVIEW = '2026.12.22.232701'
  const statusOf = (channel: EngineChannel): EngineStatus => ({
    engines: [
      {
        name: 'yt-dlp',
        installed: channel === 'preview' ? PREVIEW : '2026.12.12',
        update: null,
        previous: null,
      },
    ],
    channel,
    isChecking: false,
    checkedAt: null,
    problem: null,
  })
  let asked: string[]
  beforeEach(() => {
    asked = []
    jest.spyOn(grabmux, 'getEngines').mockResolvedValue(statusOf('stable'))
    jest.spyOn(grabmux, 'useEngineChannel').mockImplementation(({ channel }) => {
      asked.push(channel)
      return Promise.resolve(statusOf(channel))
    })
  })
  afterEach(() => jest.restoreAllMocks())

  it('are chosen in Settings, which shows the kind in use', async () => {
    await openPage('Settings')
    expect(await screen.findByText('yt-dlp 2026.12.12')).toBeOnTheScreen()
    await press('Preview', 'radio')
    expect(await screen.findByText(`yt-dlp ${PREVIEW} (preview)`)).toBeOnTheScreen()
    await press('Stable', 'radio')
    expect(await screen.findByText('yt-dlp 2026.12.12')).toBeOnTheScreen()
    expect(asked).toEqual(['preview', 'stable'])
  })

  it('are offered once after a site has changed', async () => {
    const failed = (engineUpdate: 'preview' | 'preview-known'): DetailsReply => ({
      status: 'failed',
      failure: { kind: 'extraction', log: null, engineUpdate },
    })
    const read = jest.spyOn(grabmux, 'readDetails').mockResolvedValue(failed('preview'))
    await act(
      async () =>
        void (await fireEvent.changeText(screen.getByLabelText('Video link'), `${LINK} `)),
    )
    expect(await screen.findByText(/A preview version of it has newer repairs/)).toBeOnTheScreen()
    read.mockResolvedValue(failed('preview-known'))
    await press('Install preview and try again')
    expect(await screen.findByRole('button', { name: 'Read the video again' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Install preview and try again' })).toBeNull()
    expect(asked).toEqual(['preview'])
    expect(read).toHaveBeenCalledTimes(2)
    await act(
      async () => void (await fireEvent.changeText(screen.getByLabelText('Video link'), '')),
    )
  })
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
      async () => void (await fireEvent.changeText(screen.getByLabelText('Video link'), LINK)),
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
      async () => void (await fireEvent.changeText(screen.getByLabelText('Video link'), LINK)),
    )
    expect(await screen.findByText(/usual quality from Settings: Plays anywhere/)).toBeOnTheScreen()
    await press('Save now')
    expect(await screen.findByRole('header', { name: 'Queue' })).toBeOnTheScreen()
    expect(await screen.findByText('saved and checked', {}, SLOW)).toBeOnTheScreen()
    await press('Remove: Local: clip')
    await openPage('Download')
    expect(screen.getByLabelText('Video link').props['value']).toBe('')
  }, 60_000)

  it('offers a video from the history again, with its link and what was saved before', async () => {
    await openPage('History')
    await screen.findByLabelText('Open file: Local: clip', {}, SLOW).catch(() => null)
    const more = screen.getAllByRole('button', { name: 'More: Local: clip' })[0]!
    await act(async () => void (await fireEvent.press(more)))
    // On a real phone, Grabmux could now read it like the link of another app.
    const copy = jest.spyOn(Clipboard, 'setStringAsync').mockImplementation((text) => {
      phone.copied = text
      return Promise.resolve(true)
    })
    await press('Copy link: Local: clip')
    expect(await screen.findByText('Link copied')).toBeOnTheScreen()
    expect(copy).toHaveBeenCalledWith('https://www.youtube.com/watch?v=localvid_01')
    // Grabmux itself copied it, so it is not offered as a new one.
    await act(async () => comeToFront())
    expect(screen.getByRole('header', { name: 'History' })).toBeOnTheScreen()

    await act(
      async () =>
        void (await fireEvent.press(screen.getAllByLabelText('Download again: Local: clip')[0]!)),
    )
    expect(await screen.findByText(/^You saved this video today, .*: /)).toBeOnTheScreen()
    expect(await screen.findByRole('radio', { name: /^Audio only/ }, SLOW)).toBeOnTheScreen()
    const before = phone.opened.length
    await press('Open')
    expect(phone.opened).toHaveLength(before + 1)
    await press('Add to queue')

    // Nothing that was chosen before is thrown away without a question.
    await act(
      async () =>
        void (await fireEvent.changeText(
          screen.getByLabelText('Video link'),
          'https://youtu.be/localvid_01 https://youtu.be/localvid_02',
        )),
    )
    const out = await screen.findByRole('checkbox', { name: /Leave out 1 video that you saved/ })
    await act(async () => void (await fireEvent.press(out)))
    expect(screen.getByRole('button', { name: 'Add 1 video to queue' })).toBeOnTheScreen()
    await openPage('History')
    await act(
      async () =>
        void (await fireEvent.press(screen.getAllByLabelText('Download again: Local: clip')[0]!)),
    )
    expect(await screen.findByText(/not saved yet: A list of links/)).toBeOnTheScreen()
    await press('Keep it open')
    await openPage('Download')
    expect(screen.getByRole('button', { name: 'Add 1 video to queue' })).toBeOnTheScreen()
  }, 60_000)

  it('changes a waiting video, and brings back what was removed', async () => {
    await openPage(/^Queue/)
    expect(await screen.findByText(/^Plays anywhere, /)).toBeOnTheScreen()
    await press('Change: Local: clip')
    await press(/^Audio only/, 'radio')
    await press('Save choice')
    expect(await screen.findByText(/^Audio only, /)).toBeOnTheScreen()
    await press('Remove: Local: clip')
    expect(await screen.findByText('The queue is empty')).toBeOnTheScreen()
    await press('Undo')
    expect(await screen.findByText(/^Audio only, /)).toBeOnTheScreen()
    await press('Remove: Local: clip')

    await openPage('History')
    const count = (await grabmux.getHistory()).length
    await press('Clear history')
    const clear = screen.getAllByRole('button', { name: 'Clear history' })[0]!
    await act(async () => void (await fireEvent.press(clear)))
    expect(await screen.findByText('No saved videos in the list')).toBeOnTheScreen()
    expect(await screen.findByText(/^Removed from the history: /)).toBeOnTheScreen()
    await press('Undo')
    await waitFor(async () => expect(await grabmux.getHistory()).toHaveLength(count))
  }, 60_000)

  it('puts several links in the queue and saves them one after the other', async () => {
    await act(
      async () =>
        void (await fireEvent.changeText(
          screen.getByLabelText('Video link'),
          `${LINK} https://youtu.be/localvid_02`,
        )),
    )
    await press('Add 2 videos to queue')
    await openPage(/^Queue \(2\)/)
    await press(/^Remove: .*localvid_02$/)
    await press('Start queue')
    expect(await screen.findByText('saved and checked', {}, SLOW)).toBeOnTheScreen()
  }, 60_000)

  it('keeps a failed video in the history with its reason, its log and a second try', async () => {
    const title = 'https://www.youtube.com/watch?v=localvid_02'
    const readable = readFileSync(video.infoFile, 'utf8')
    writeFileSync(video.infoFile, 'nothing that yt-dlp understands')
    await act(async () => void (await grabmux.addLinksToQueue({ links: [title] })))
    await act(async () => void (await grabmux.startQueue()))
    await openPage('History')
    const reason = /^Not saved: /
    expect(await screen.findByText(reason, {}, SLOW)).toBeOnTheScreen()
    await press('Failed', 'radio')
    expect(screen.queryByLabelText('Open file: Local: clip')).toBeNull()

    await press(`Try again: ${title}`)
    expect(
      await screen.findByText(/^It (is being tried again now|waits for its turn)/),
    ).toBeTruthy()
    await screen.findByRole('button', { name: `Try again: ${title}` }, SLOW)
    expect(await grabmux.getFailed()).toHaveLength(1)
    writeFileSync(video.infoFile, readable)

    await press(`More: ${title}`)
    await press(`Copy log: ${title}`)
    expect(await screen.findByText('The log was copied.')).toBeOnTheScreen()
    await press(`Remove from list: ${title}`)
    await waitFor(() => expect(screen.queryByText(reason)).toBeNull())
    await press('Undo')
    expect(await screen.findByText(reason)).toBeOnTheScreen()
    await press('All', 'radio')
    expect(screen.getAllByLabelText('Open file: Local: clip').length).toBeGreaterThan(0)
  }, 60_000)
})

it('lists the sites with what works, and goes back to Settings', async () => {
  await openPage('Settings')
  await press('Which sites work')
  for (const site of Object.values(SITES)) {
    expect(screen.getByRole('header', { name: site })).toBeOnTheScreen()
  }
  expect(screen.getByText(/^Works: Videos and Shorts/)).toBeOnTheScreen()
  await act(() => void goBack())
  expect(screen.getByRole('button', { name: 'Which sites work' })).toBeOnTheScreen()
})

it('says who may see it before the first story is opened, once', async () => {
  const failure = { kind: 'story', site: 'instagram', log: null, signIn: 'none' } as const
  const read = jest.spyOn(grabmux, 'readDetails').mockResolvedValue({ status: 'failed', failure })
  const link = 'https://www.instagram.com/stories/kites/'
  const open = () => act(() => useVideoStore.getState().changeLink(link, true))
  await open()
  expect(await screen.findByText('Save only stories that you may save.')).toBeOnTheScreen()
  expect(read).not.toHaveBeenCalled()
  await press('Open the story')
  expect(await screen.findByText('Instagram did not show this story')).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Use an Instagram sign-in' })).toBeOnTheScreen()
  await act(() => useVideoStore.getState().changeLink('', true))
  await open()
  expect(await screen.findByText('Instagram did not show this story')).toBeOnTheScreen()
  expect(read.mock.calls.filter(([asked]) => asked === link)).toHaveLength(2)
  await act(() => useVideoStore.getState().changeLink('', true))
  read.mockRestore()
})

it('says that YouTube may hold back better versions, and can read without the sign-in', async () => {
  const low = { resolution: 360, label: '360p', estimatedBytes: null }
  const read = jest.spyOn(grabmux, 'readDetails').mockResolvedValue({ status: 'replaced' })
  const shown = {
    id: 'lowvideo_01',
    title: 'Low video',
    channel: null,
    durationSeconds: 3,
    thumbnailUrl: null,
    hasPicture: true,
    qualities: [low],
    isPartlyProtected: false,
    heldBack: 'signed-in',
    chapters: 0,
    compatible: low,
    audio: null,
    audioM4a: null,
    subtitles: [],
  } as const
  const video = { ...shown, qualities: [low], subtitles: [] }
  const link = 'https://www.youtube.com/watch?v=lowvideo_01'
  await act(async () => useVideoStore.setState({ link, state: { status: 'ready', video } }))
  expect(screen.getByText(/only a low quality with your sign-in/)).toBeOnTheScreen()
  await press('Read without the sign-in')
  expect(read).toHaveBeenCalledWith(link, true)
  read.mockRestore()
  await act(async () => useVideoStore.setState({ link: '', state: { status: 'empty' } }))
})

it('offers in Settings the forms that exist', async () => {
  await openPage('Settings')
  expect(screen.getByText(reportWords.inSettings)).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: reportWords.github })).toBeOnTheScreen()
  const reports = screen.queryAllByRole('button', { name: 'Report a problem' })
  expect(reports).toHaveLength(REPORT_PAGE ? 1 : 0)
})

const known = 'Known problem with YouTube'

it('shows a problem that everyone has at the top, until it is closed', async () => {
  await waitFor(() => expect(screen.getByText(known)).toBeOnTheScreen())
  expect(asked.filter((address) => address === NOTICE)).toHaveLength(1)
  expect(screen.getByText(/Many videos cannot be read\./)).toHaveTextContent(
    /Grabmux 1\.0\.1 fixes it\. Look for the new version in Settings\.$/,
  )
  await press('Close')
  expect(screen.queryByText(known)).toBeNull()
  await waitFor(async () => expect(await grabmux.getOutage()).toMatchObject({ isClosed: true }))
  await act(() => useOutageStore.getState().load())
  expect(screen.queryByText(known)).toBeNull()
})

it('shows it in the message of a failure that it explains, also when it was closed', async () => {
  const fail = (kind: 'extraction' | 'private') =>
    act(async () =>
      useVideoStore.setState({ state: { status: 'failed', failure: { kind, log: null } } }),
    )
  await fail('extraction')
  await waitFor(() => expect(screen.getAllByText(known)).toHaveLength(1))
  // This video has a reason of its own.
  await fail('private')
  expect(screen.queryByText(known)).toBeNull()
  await act(async () => useVideoStore.setState({ state: { status: 'empty' } }))
})
