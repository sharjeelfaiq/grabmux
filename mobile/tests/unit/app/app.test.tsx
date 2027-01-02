import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import type { DetailsReply, EngineChannel, EngineStatus } from '@shared/api'
import * as Clipboard from 'expo-clipboard'
import { readFileSync, writeFileSync } from 'node:fs'
import type { ComponentType } from 'react'
import { AppState, BackHandler, StyleSheet } from 'react-native'
import { REPORT_PAGE } from '@shared/app-info'
import { reportWords } from '@shared/facts/problems/reports'
import { SITES } from '@shared/facts/sites/sites'
import { useOutageStore } from '@shared/ui/problems/outage-store'
import { useAppStore } from '@shared/ui/app/app-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { startBackend } from '@/backend/start-backend'
import { NO_SOUNDS, phone, savedPath } from '../../native/engine'
import { serveVideo, type LocalVideo } from '../helpers'
import { linkField } from '../screens'

// The real screens with the real backend. Only Android and YouTube are played by this computer.
const LINK = 'https://youtu.be/localvid_01'
const withEngine = phone.hasEngine ? describe : describe.skip
const SLOW = { timeout: 20_000 }

let video: LocalVideo
let started: ReturnType<typeof startBackend>
let App: ComponentType
let showPart: (typeof import('@/features/app/place-store'))['showPart']
let useQueueStore: (typeof import('@shared/ui/queue/queue-store'))['useQueueStore']
let useHistoryStore: (typeof import('@shared/ui/saved/history-store'))['useHistoryStore']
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
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  App = (require('@/app') as typeof import('@/app')).App
  showPart = jest.requireActual<typeof import('@/features/app/place-store')>(
    '@/features/app/place-store',
  ).showPart
  useQueueStore = jest.requireActual<typeof import('@shared/ui/queue/queue-store')>(
    '@shared/ui/queue/queue-store',
  ).useQueueStore
  useHistoryStore = jest.requireActual<typeof import('@shared/ui/saved/history-store')>(
    '@shared/ui/saved/history-store',
  ).useHistoryStore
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
  await openHome()
})

const press = async (name: string | RegExp, role = 'button') =>
  act(async () => void (await fireEvent.press(screen.getByRole(role as 'button', { name }))))
const openHome = () => act(async () => showPart('saved'))
const openDownloads = () => act(async () => showPart('downloading'))
/** Opens Settings, and one of its lines. */
const openSettings = async (line?: RegExp) => {
  await openHome()
  await press('Settings')
  if (line) await press(line)
}
/** Puts a link into the field, as if it was pasted. */
const enter = async (link: string) => {
  const field = await linkField()
  await act(async () => void (await fireEvent.changeText(field, link)))
}
const more = (title: string) =>
  act(
    async () =>
      void (await fireEvent.press(
        screen.getAllByRole('button', { name: `More: ${title}` }).at(-1)!,
      )),
  )

it('starts with one thing to do and the notice, until it is confirmed', async () => {
  expect(screen.getByRole('header', { name: 'Save a video to this phone' })).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Paste' })).toBeOnTheScreen()
  expect(screen.getByText(/^Download only videos you own/)).toBeOnTheScreen()
  // Before that, what was copied is left alone.
  phone.copied = 'some words'
  await act(async () => comeToFront())
  expect(phone.copied).toBe('some words')
  await press('I understand')
  await waitFor(() => expect(phone.copied).toBeNull())
  await waitFor(() => expect(screen.queryByRole('button', { name: 'I understand' })).toBeNull())
})

/** The user copies something in another app and opens Grabmux again. */
const copy = async (text: string) => {
  phone.copied = text
  await act(async () => comeToFront())
  await act(async () => void (await new Promise((done) => setTimeout(done, 50))))
}
const linkNow = () => useVideoStore.getState().link

it('fills in a video link that was copied, once, and does not download it', async () => {
  await copy('some other words')
  expect(linkNow()).toBe('')
  await openSettings()
  await copy('https://youtu.be/localvid_01?si=abc')
  expect(linkNow()).toBe('https://www.youtube.com/watch?v=localvid_01')
  expect(screen.getByText(/the link that you copied/)).toBeOnTheScreen()
  expect(await grabmux.getQueue()).toMatchObject({ items: [], isRunning: false })
  expect(phone.isWorking).toBe(false)

  // It never replaces what is in the field.
  await copy('https://youtu.be/othervid_01')
  expect(linkNow()).toBe('https://www.youtube.com/watch?v=localvid_01')
  await enter('')
  expect(screen.queryByText(/the link that you copied/)).toBeNull()
  phone.copied = null
})

it('can be without sounds', async () => {
  await openSettings()
  await press('Sounds', 'switch')
  await waitFor(async () => expect(await grabmux.getSettings()).toMatchObject({ sounds: false }))
  await act(async () => void (await grabmux.setSettings({ sounds: true })))
})

describe('the list of sounds', () => {
  const LINE = /^Notification sound/
  beforeEach(() => {
    phone.sounds = []
    phone.appliedSound = null
    phone.deviceSounds = { ...NO_SOUNDS, device: ['Argon', 'Neon'] }
  })
  afterEach(async () => {
    phone.deviceSounds = NO_SOUNDS
    await act(async () => void (await grabmux.setSettings({ notificationSound: 'two-lines' })))
  })
  const isChosen = (name: string) =>
    expect(screen.getByRole('radio', { name })).toHaveProp('accessibilityState', { checked: true })

  it('has our own ones, the usual one first, and those of the phone below', async () => {
    await openSettings(LINE)
    await waitFor(() => screen.getByRole('radio', { name: 'Neon' }))
    const names = screen.getAllByRole('radio').map((row) => String(row.props.accessibilityLabel))
    expect(names).toEqual([
      ...['Two lines, one note, default', 'Grab-mux', 'The catch', 'The play button'],
      ...['In the pocket', 'Argon', 'Neon'],
    ])
    isChosen('Two lines, one note, default')
    await press('Play "Completed"')
    await press('Play "Failed"')
    expect(phone.sounds).toEqual(['saved of two-lines', 'needs-you of two-lines'])
    await press('Choose others in Android')
    expect(phone.isInNoticeSettings).toBe(true)
  })

  it('plays and keeps what is pressed, also a sound of the phone', async () => {
    await openSettings(LINE)
    await press('Grab-mux', 'radio')
    await waitFor(() => expect(phone.appliedSound).toBe('grab-mux'))
    await press('Neon', 'radio')
    await waitFor(() => isChosen('Neon'))
    expect(phone.sounds).toEqual(['saved of grab-mux', 'saved of device/Neon'])
    expect(phone.appliedSound).toBe('device/Neon')
    expect(await grabmux.getSettings()).toMatchObject({ notificationSound: 'device/Neon' })
    screen.getByText('This is one sound, so it is heard for both.')
    await press('Close')
    screen.getByText('Neon')
  })

  it('keeps what was set in Android until a sound is pressed here', async () => {
    phone.deviceSounds.outside = [
      { sound: 'saved', name: 'Rain' },
      { sound: 'needs-you', name: null },
    ]
    await openSettings(LINE)
    await waitFor(() => screen.getByText(/^For Completed, you chose "Rain" in Android/))
    screen.getByText(/^Failed is silent in Android's settings/)
    await press('The catch', 'radio')
    await waitFor(() => expect(screen.queryByText(/"Rain"/)).toBeNull())
  })

  it('says why nothing is heard, and plays nothing then', async () => {
    phone.deviceSounds.silence = 'ringer'
    await openSettings(LINE)
    await waitFor(() => screen.getByText(/^This phone is on silent or vibrate/))
    await press('The catch', 'radio')
    await waitFor(() => isChosen('The catch'))
    expect(phone.sounds).toEqual([])
  })

  it('is heard with the first press after the phone was silent', async () => {
    phone.deviceSounds.silence = 'do-not-disturb'
    await openSettings(LINE)
    await waitFor(() => screen.getByText(/^Do not disturb is on/))
    // From Android's own bar, so the app stays open.
    phone.deviceSounds.silence = null
    await press('The catch', 'radio')
    await waitFor(() => expect(phone.sounds).toEqual(['saved of the-catch']))
  })

  it('uses the usual one where the sound of a copy is missing, and says so', async () => {
    const copy = { notificationSound: 'device/Windows Notify' }
    await openSettings()
    await act(async () => void (await useAppStore.getState().useCopy(copy)))
    expect(phone.appliedSound).toBe('device/Windows Notify')
    await press(LINE)
    await waitFor(() =>
      screen.getByText(
        '"Windows Notify" is not on this device, so "Two lines, one note" is heard.',
      ),
    )
  })
})

it('does not even look at what was copied when that is switched off', async () => {
  await openSettings()
  await press('Use copied links', 'switch')
  await waitFor(async () =>
    expect(await grabmux.getSettings()).toMatchObject({ copiedLinks: 'off' }),
  )
  await openHome()
  await copy('https://youtu.be/othervid_01')
  expect(linkNow()).toBe('')
  expect(phone.copied).toBe('https://youtu.be/othervid_01')
  phone.copied = null
  await act(async () => void (await grabmux.setSettings({ copiedLinks: 'fill' })))
})

it('explains a wrong link beside the field', async () => {
  await enter('https://www.youtube.com/feed/library')
  expect(await screen.findByRole('alert')).toHaveTextContent(/YouTube/)
  await enter('')
})

it('pastes from every part, and opens the field when no link was copied', async () => {
  const read = jest
    .spyOn(grabmux, 'readDetails')
    .mockResolvedValue({ status: 'failed', failure: { kind: 'removed', log: null } })
  const copied = jest.spyOn(grabmux, 'readClipboard').mockResolvedValue(LINK)
  await openDownloads()
  await press('Paste')
  expect(await screen.findByText('This video was removed')).toBeOnTheScreen()
  expect(screen.queryByLabelText('Video link')).toBeNull()
  await press('Close')

  copied.mockResolvedValue('red kites')
  await press('Paste')
  expect(await screen.findByLabelText('Video link')).toHaveDisplayValue('red kites')
  expect(screen.getByRole('button', { name: 'Search YouTube' })).toBeOnTheScreen()
  await act(async () => void goBack())
  expect(screen.getByRole('header', { name: 'Downloading' })).toBeOnTheScreen()
  expect(linkNow()).toBe('')

  // What is wrong with a link is said beside the field.
  copied.mockResolvedValue('https://www.youtube.com/feed/library')
  await press('Paste')
  expect(await screen.findByRole('alert')).toHaveTextContent(/YouTube/)
  await act(async () => void goBack())
  expect(screen.queryByRole('alert')).toBeNull()
  read.mockRestore()
  copied.mockRestore()
})

it('goes back one step at a time, and leaves the app only from the first page', async () => {
  await openSettings()
  await press('About and licences')
  if (phone.hasEngine) {
    expect(await screen.findByText(/^yt-dlp \d/)).toBeOnTheScreen()
    expect(screen.getByText(/^QuickJS \d/)).toBeOnTheScreen()
  }
  await act(async () => void goBack())
  expect(screen.getByRole('header', { name: 'Settings' })).toBeOnTheScreen()
  await act(async () => void goBack())
  expect(screen.getByRole('tab', { name: 'Saved' })).toBeSelected()
  await openDownloads()
  await press('Following: Nothing yet')
  expect(screen.getByText(/^Follow a channel, playlist or profile, and Grabmux/)).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Paste a link' })).toBeOnTheScreen()
  await act(async () => void goBack())
  await press('Search')
  await press('Which sites work: 18')
  await act(async () => void goBack())
  expect(screen.getByLabelText('Video link')).toBeOnTheScreen()
  await act(async () => void goBack())
  expect(screen.getByRole('tab', { name: 'Downloading' })).toBeSelected()
  await act(async () => void goBack())
  expect(screen.getByRole('tab', { name: 'Saved' })).toBeSelected()
  expect(goBack()).toBe(false)
})

it('gives every control a name for screen readers and enough room for a finger', async () => {
  const lines = [
    /^Save to/,
    /^Names/,
    /^Inside/,
    /^Proxy and connection/,
    /^Sign-ins/,
    // It reads the programs, and this computer may have none.
    ...(phone.hasEngine ? [/^Updates and versions/] : []),
    undefined,
  ]
  for (const page of ['home', 'downloading', 'search', ...lines] as const) {
    if (page === 'home') await openHome()
    else if (page === 'downloading') await openDownloads()
    else if (page === 'search') await press('Search')
    else await openSettings(page)
    if (`${page}` === '/^Updates and versions/') await screen.findByText(/^yt-dlp /)
    const controls = (['button', 'tab', 'radio', 'switch', 'combobox'] as const).flatMap((role) =>
      screen.queryAllByRole(role),
    )
    expect(controls.length).toBeGreaterThan(1)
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
  await openSettings(/^Quality: Plays anywhere/)
  expect(screen.getByLabelText('Default quality: Plays anywhere')).toBeOnTheScreen()
  await press('MKV', 'radio')
  await openSettings(/^Inside the file: Details, chapters, cover/)
  await press('Chapters in the file', 'switch')
  await openSettings(/^Theme/)
  await press('Dark', 'radio')
  await waitFor(async () =>
    expect(await grabmux.getSettings()).toMatchObject({
      defaultContainer: 'mkv',
      chapters: false,
      theme: 'dark',
    }),
  )
  await press('Same as the phone', 'radio')
  await act(
    async () => void (await grabmux.setSettings({ defaultContainer: 'mp4', chapters: true })),
  )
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
    bytes: null,
    renewed: [],
    isOffered: false,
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
    await openSettings(/^Updates and versions/)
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
    await enter(`${LINK} `)
    expect(
      await screen.findByText(/A preview of the download engine may fix this/),
    ).toBeOnTheScreen()
    read.mockResolvedValue(failed('preview-known'))
    await press('Install preview and try again')
    expect(await screen.findByRole('button', { name: 'Read the video again' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Install preview and try again' })).toBeNull()
    expect(asked).toEqual(['preview'])
    expect(read).toHaveBeenCalledTimes(2)
    await enter('')
  })
})

it('uses a folder that the user chose, and goes back to Downloads', async () => {
  phone.folders.set('content://tree/card', { path: '/tmp', name: 'Card/Videos', freeBytes: 9e9 })
  phone.picks.push('content://tree/card')
  await openSettings(/^Save to/)
  await press('Change folder')
  expect((await screen.findAllByText('Card/Videos')).length).toBeGreaterThan(0)
  await press('Use Downloads')
  expect((await screen.findAllByText('Downloads/Grabmux')).length).toBeGreaterThan(0)
})

withEngine('with a video', () => {
  it('shows it, saves it, lists it and shares it', async () => {
    await enter(LINK)
    expect(await screen.findByText('Local: clip', {}, SLOW)).toBeOnTheScreen()
    expect(screen.getByRole('radio', { name: /^Plays anywhere/ })).toBeChecked()

    await press(/^Download/)
    expect(await screen.findByText('Saved and checked', {}, SLOW)).toBeOnTheScreen()
    await press('Share')
    expect(phone.shared.at(-1)).toMatch(/video\/mp4$/)
    expect(screen.getByRole('button', { name: 'Watch' })).toBeOnTheScreen()
    await more('Local: clip')
    await press('Open in another app')
    expect(phone.opened.at(-1)).toMatch(/video\/mp4$/)

    const [saved] = await grabmux.getHistory()
    expect(savedPath(saved!.file)).toMatch(/\.mp4$/)
    const close = screen.getByRole('button', { name: 'Close' })
    await act(async () => void (await fireEvent.press(close)))
    expect(screen.queryByText('Saved and checked')).toBeNull()
    expect(screen.getByText(/^What is being saved, and what waits,/)).toBeOnTheScreen()

    await openHome()
    expect(await screen.findByLabelText('Watch: Local: clip')).toBeOnTheScreen()
    await more('All saved videos')
    await press('Clear history')
    await press('Keep history')
    expect(screen.getByLabelText('Watch: Local: clip')).toBeOnTheScreen()
  }, 60_000)

  it('saves a video with the usual quality before its details are there', async () => {
    await enter(LINK)
    expect(await screen.findByText(/usual quality from Settings: Plays anywhere/)).toBeOnTheScreen()
    await press('Save now')
    expect(linkNow()).toBe('')
    await waitFor(async () => expect(await grabmux.getHistory()).toHaveLength(2), SLOW)
    await openHome()
    expect(await screen.findAllByLabelText('Watch: Local: clip')).toHaveLength(2)
  }, 60_000)

  it('offers a video from the history again, with its link and what was saved before', async () => {
    await screen.findAllByLabelText('Watch: Local: clip', {}, SLOW)
    await more('Local: clip')
    // On a real phone, Grabmux could now read it like the link of another app.
    const copy = jest.spyOn(Clipboard, 'setStringAsync').mockImplementation((text) => {
      phone.copied = text
      return Promise.resolve(true)
    })
    await press('Send: Local: clip')
    await press('Copy link: Local: clip')
    expect(await screen.findByText('Link copied')).toBeOnTheScreen()
    expect(copy).toHaveBeenCalledWith('https://www.youtube.com/watch?v=localvid_01')
    // Grabmux itself copied it, so it is not offered as a new one.
    await act(async () => comeToFront())
    expect(linkNow()).toBe('')

    await more('Local: clip')
    await press('Download again: Local: clip')
    expect(await screen.findByText(/^You saved this video today, .*: /)).toBeOnTheScreen()
    expect(await screen.findByRole('radio', { name: 'Audio only' }, SLOW)).toBeOnTheScreen()
    const before = phone.opened.length
    await press('Open file')
    expect(phone.opened).toHaveLength(before + 1)
    await press('Later: Add to queue')

    await enter('https://youtu.be/localvid_01 https://youtu.be/localvid_02')
    const out = await screen.findByRole('checkbox', { name: /Leave out 1 video that you saved/ })
    await act(async () => void (await fireEvent.press(out)))
    expect(screen.getByRole('button', { name: 'Add 1 video to queue' })).toBeOnTheScreen()
    await enter('')
  }, 60_000)

  it('changes a waiting video, and brings back what was removed', async () => {
    const waiting = async () =>
      (await grabmux.getQueue()).items
        .filter(({ state }) => state === 'waiting')
        .map(({ quality }) => quality.kind)
    await openDownloads()
    expect(await screen.findByRole('header', { name: 'Next' })).toBeOnTheScreen()
    expect(await waiting()).toEqual(['compatible'])
    await more('Local: clip')
    await press('Change quality: Local: clip')
    await press('Audio only', 'radio')
    await press('Save choice')
    await waitFor(async () => expect(await waiting()).toEqual(['audio']))
    await more('Local: clip')
    await press('Remove: Local: clip')
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Next' })).toBeNull())
    await press('Undo')
    expect(await screen.findByRole('header', { name: 'Next' })).toBeOnTheScreen()
    await more('Local: clip')
    await press('Remove: Local: clip')

    await openHome()
    const count = (await grabmux.getHistory()).length
    await more('All saved videos')
    await press('Clear history')
    const clear = screen.getAllByRole('button', { name: 'Clear history' }).at(-1)!
    await act(async () => void (await fireEvent.press(clear)))
    await waitFor(() => expect(screen.queryByLabelText('Watch: Local: clip')).toBeNull())
    expect(await screen.findByText(/^Removed from the history: /)).toBeOnTheScreen()
    await press('Undo')
    await waitFor(async () => expect(await grabmux.getHistory()).toHaveLength(count))
  }, 60_000)

  it('puts several links in the queue and saves them one after the other', async () => {
    const count = (await grabmux.getHistory()).length
    await enter(`${LINK} https://youtu.be/localvid_02`)
    await press('Add 2 videos to queue')
    expect(await screen.findByText(/^Added to the queue: /)).toBeOnTheScreen()
    await more('https://www.youtube.com/watch?v=localvid_02')
    await press(/^Remove: .*localvid_02$/)
    await press('Start all')
    await waitFor(async () => expect(await grabmux.getHistory()).toHaveLength(count + 1), SLOW)
  }, 60_000)

  it('keeps a failed video in the history with its reason, its log and a second try', async () => {
    const title = 'https://www.youtube.com/watch?v=localvid_02'
    const readable = readFileSync(video.infoFile, 'utf8')
    writeFileSync(video.infoFile, 'nothing that yt-dlp understands')
    await act(async () => void (await grabmux.addLinksToQueue({ links: [title] })))
    await act(async () => void (await grabmux.startQueue()))
    await openDownloads()
    const inQueue = 'Failed: Something went wrong'
    expect(await screen.findByText(inQueue, {}, SLOW)).toBeOnTheScreen()
    // While it is in the queue, it is shown only there.
    await openHome()
    expect(screen.queryByText(/^Not saved: /)).toBeNull()
    await openDownloads()
    const failedLog = async () =>
      (await grabmux.getQueue()).items.find(({ state }) => state === 'failed')?.log
    const first = await failedLog()
    await press(`Try again: ${title}`)
    await waitFor(async () => {
      const log = await failedLog()
      expect(log).toBeTruthy()
      expect(log).not.toBe(first)
    }, SLOW)
    expect(await screen.findByText(inQueue)).toBeOnTheScreen()
    expect(await grabmux.getFailed()).toHaveLength(1)
    writeFileSync(video.infoFile, readable)
    // After the next start of the app, it is only among the saved ones.
    await act(async () => {
      for (const { id } of (await grabmux.getQueue()).items) await grabmux.removeFromQueue({ id })
      useQueueStore.setState({ queue: await grabmux.getQueue() })
      await useHistoryStore.getState().load()
    })
    await openHome()
    const reason = /^Not saved: /
    expect(await screen.findByText(reason)).toBeOnTheScreen()
    await press('Not saved', 'radio')
    expect(screen.queryByLabelText('Watch: Local: clip')).toBeNull()

    await more(title)
    await press(`Copy log: ${title}`)
    expect(await screen.findByText('The log was copied.')).toBeOnTheScreen()
    await press(`Remove from list: ${title}`)
    await waitFor(() => expect(screen.queryByText(reason)).toBeNull())
    await press('Undo')
    expect(await screen.findByText(reason)).toBeOnTheScreen()
    await press('All', 'radio')
    expect(screen.getAllByLabelText('Watch: Local: clip').length).toBeGreaterThan(0)
  }, 60_000)
})

it('lists the sites with what works, and goes back to Settings', async () => {
  await openSettings()
  await press('Which sites work')
  for (const site of Object.values(SITES)) {
    expect(screen.getByRole('button', { name: site })).toBeOnTheScreen()
  }
  await press('YouTube')
  expect(screen.getByText(/^Works: Videos and Shorts/)).toBeOnTheScreen()
  await press('Close')
  const search = screen.getByLabelText('Search untested sites')
  await act(async () => void (await fireEvent.changeText(search, '9gag')))
  expect(screen.getByText('9gag')).toBeOnTheScreen()
  expect(screen.getByText('Not tested with Grabmux.')).toBeOnTheScreen()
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
    chapters: [] as never[],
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
  expect(read).toHaveBeenCalledWith(link, { withoutSignIn: true })
  read.mockRestore()
  await act(async () => useVideoStore.setState({ link: '', state: { status: 'empty' } }))
})

it('offers in Settings the forms that exist', async () => {
  await openSettings(/^Feedback/)
  expect(
    screen.getByText(new RegExp(reportWords.inSettings.replaceAll('.', '\\.'))),
  ).toBeOnTheScreen()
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
