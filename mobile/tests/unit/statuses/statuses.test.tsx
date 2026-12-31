import { FAVOURITES } from '@shared/api'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  unlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import type { ComponentType } from 'react'
import { AccessibilityInfo, AppState, BackHandler } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import { phone } from '../../native/engine'
import { whatsapp } from '../../native/statuses'
import { players } from '../../native/video'

// Nothing has a size here. The list has 400 dp, and each tile is 100 dp high.
jest.mock('@/features/saved/picture-places', () => ({
  ...jest.requireActual<object>('@/features/saved/picture-places'),
  boxOf: (view: { props: { testID?: string } } | null) => {
    const room = { x: 0, y: 0, width: 400, height: 800 }
    return view?.props.testID ? { ...room, height: 100 } : view && room
  },
}))

// The real screen with the real history. WhatsApp's folder is a made-up one on this computer.
const FOLDER = join(phone.root, 'statuses')
const BUSINESS = join(phone.root, 'business')
const SAVED = join(phone.downloads, 'Grabmux')
const TIME = new Date(2026, 11, 25, 18, 4)

let App: ComponentType
/** Loaded late like the app itself, because it needs the backend. */
const statusStore = () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  (require('@/features/statuses/status-store') as typeof import('@/features/statuses/status-store'))
    .useStatusStore
type WatchStore = typeof import('@shared/ui/watch/watch-store')
const watchStore = () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  (require('@shared/ui/watch/watch-store') as WatchStore).useWatchStore
const shownKinds = () =>
  watchStore()
    .getState()
    .list?.map(({ kind }) => kind)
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
  const { setSaveStatus } =
    require('@/features/statuses/save-status') as typeof import('@/features/statuses/save-status')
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
  await waitFor(() => expect(screen.queryByText('Looking for statuses')).toBeNull())
}
const names = () =>
  screen
    .queryAllByRole('checkbox')
    .map((tile) =>
      String((tile.props as { accessibilityLabel: string }).accessibilityLabel).replace(
        'Choose: ',
        '',
      ),
    )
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
  await press(/^Choose: Video/, 'checkbox')
  expect(screen.getByText('1 chosen')).toBeOnTheScreen()
  expect(screen.getByText(/Ask the person who posted it/)).toBeOnTheScreen()
  await press(/^Choose: Photo/, 'checkbox')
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
  await press('Photos', 'radio')
  await act(
    async () =>
      void (await fireEvent.press(screen.getByRole('button', { name: /^More: WhatsApp Status/ }))),
  )
  await act(
    async () => void (await fireEvent.press(screen.getByRole('button', { name: /^Send: / }))),
  )
  expect(screen.getByRole('button', { name: /^Share: / })).toBeOnTheScreen()
  expect(screen.queryByRole('button', { name: /^Copy link/ })).toBeNull()
  expect(screen.queryByRole('button', { name: /^Download again/ })).toBeNull()
  await act(async () => void goBack())
})

it('leaves room below the last row for the line with the ticks, and never takes it away while it is open', async () => {
  whatsapp.folders.set('com.whatsapp', FOLDER)
  await open()
  const lines = (height: number) =>
    fireEvent(screen.getByTestId('lines-above-bar'), 'layout', {
      nativeEvent: { layout: { height } },
    })
  const room = () => {
    let view = screen.getByText(/only text or a voice message/)
    while (!view.props['contentContainerStyle']) view = view.parent!
    return (view.props['contentContainerStyle'] as { paddingBottom: number }).paddingBottom
  }
  await lines(0)
  const usual = room()
  await press(/^Choose: Photo/, 'checkbox')
  await lines(64)
  expect(room()).toBe(usual + 64 + 8)
  // The player for sound is open too, and the letters are large.
  await lines(180)
  expect(room()).toBe(usual + 180 + 8)
  await press(/^Choose: Photo/, 'checkbox')
  await lines(0)
  expect(room()).toBe(usual + 180 + 8)
  await press('Saved', 'tab')
  await press('WhatsApp Status', 'tab')
  await waitFor(() => expect(room()).toBe(usual))
})

it('never overwrites a file, also when the same status is saved again', async () => {
  whatsapp.folders.set('com.whatsapp', FOLDER)
  mkdirSync(SAVED, { recursive: true })
  const first = join(SAVED, 'WhatsApp Status 2026-12-25 18.04.jpg')
  writeFileSync(first, 'saved before')
  await open()
  await press(/^Choose: Photo/, 'checkbox')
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
  ['ENOSPC: no space left on device', /Not enough space on the phone/],
  ['EACCES: the folder cannot be used', /save folder was not found/],
  ['EIO: the copy is not complete', /could not be copied/],
])('explains %s, and adds nothing to the history', async (reason, message) => {
  whatsapp.folders.set('com.whatsapp', FOLDER)
  await open()
  const before = (await history()).length
  phone.savingFails = reason
  await press(/^Choose: Photo/, 'checkbox')
  await press('Save 1')
  expect(await screen.findByRole('alert')).toHaveTextContent(message)
  phone.savingFails = null
  expect(await history()).toHaveLength(before)
  // It keeps its tick, to try again.
  expect(screen.getByRole('button', { name: 'Save 1' })).toBeEnabled()
})

describe('with videos and photos', () => {
  const MIXED = join(phone.root, 'mixed')
  const kinds = () => names().map((name) => name.split(',')[0])
  const filter = (name: string) => screen.queryByRole('button', { name })
  beforeEach(() => {
    rmSync(MIXED, { recursive: true, force: true })
    put(MIXED, 'one.jpg')
    put(MIXED, 'two.mp4', 1)
    put(MIXED, 'three.jpg', 2)
    whatsapp.folders.set('com.whatsapp', MIXED)
  })
  // The choice outlives the page, so every test ends with the usual one.
  afterEach(() => act(async () => statusStore().setState({ kind: 'all' })))

  it('shows only one kind, and says how many there are', async () => {
    const said = jest.spyOn(AccessibilityInfo, 'announceForAccessibility')
    await open()
    expect(filter('All')).toBeSelected()
    await press('Videos')
    expect(kinds()).toEqual(['Video'])
    expect(filter('Videos')).toBeSelected()
    expect(said).toHaveBeenLastCalledWith('1 status is shown')
    await press('Photos')
    expect(kinds()).toEqual(['Photo', 'Photo'])
    expect(said).toHaveBeenLastCalledWith('2 statuses are shown')
    // It stays when the user has been elsewhere.
    await act(async () => void goBack())
    await press('WhatsApp Status', 'tab')
    await waitFor(() => expect(kinds()).toEqual(['Photo', 'Photo']))
  })

  it.each([['two.mp4'], ['one.jpg', 'three.jpg']])('has no filters without %s', async (...gone) => {
    for (const name of gone) unlinkSync(join(MIXED, name))
    await open()
    expect(names().length).toBeGreaterThan(0)
    expect(filter('All')).toBeNull()
  })

  it('shows all again when the chosen kind is gone, and does not go back to it', async () => {
    await open()
    await press('Videos')
    unlinkSync(join(MIXED, 'two.mp4'))
    await act(async () => void (await comeBack()))
    expect(kinds()).toEqual(['Photo', 'Photo'])
    expect(filter('Videos')).toBeNull()
    put(MIXED, 'four.mp4', 3)
    await act(async () => void (await comeBack()))
    expect(kinds()).toEqual(['Video', 'Photo', 'Photo'])
    expect(filter('All')).toBeSelected()
  })

  it('keeps ticks that the filter hides, says so, and saves all of them', async () => {
    await open()
    await press(/^Choose: Video/, 'checkbox')
    await press('Photos')
    await act(async () => void (await fireEvent.press(screen.getAllByRole('checkbox')[0]!)))
    expect(screen.getByText('2 chosen, 1 not in view')).toBeOnTheScreen()
    await press('Save 2')
    expect(await screen.findByText('Saved 2 files. They are under Saved.')).toBeOnTheScreen()
    expect(filter('Photos')).toBeSelected()
  })

  it('has all of them without a button, and only a tick of another kind is not in view', async () => {
    for (let number = 0; number < 200; number++) put(MIXED, `more-${number}.jpg`, 10 + number)
    await open()
    // Those far below are drawn once the page is there.
    expect(names().length).toBeGreaterThan(30)
    expect(names().length).toBeLessThan(150)
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
    await act(async () => void (await fireEvent.press(screen.getAllByRole('checkbox').at(-1)!)))
    await press('Photos')
    expect(screen.getByText('1 chosen')).toBeOnTheScreen()
    await press('Videos')
    expect(screen.getByText('1 chosen, 1 not in view')).toBeOnTheScreen()
  })

  it('stays between WhatsApp and WhatsApp Business, also when one has a single kind', async () => {
    whatsapp.installed = ['com.whatsapp', 'com.whatsapp.w4b']
    whatsapp.folders.set('com.whatsapp.w4b', BUSINESS)
    await open()
    await press('Videos')
    await press('WhatsApp Business', 'radio')
    await waitFor(() => expect(kinds()).toEqual(['Photo']))
    expect(filter('Videos')).toBeNull()
    await press('WhatsApp', 'radio')
    await waitFor(() => expect(kinds()).toEqual(['Video']))
  })
})

describe('a tap on a status', () => {
  const OPENED = join(phone.root, 'opened')
  const SCREEN = { width: 400, height: 800 }
  const pages = () => screen.getByTestId('videos')
  /** From here on, a file that was saved before counts as another one. */
  let round = 0
  const file = (name: string) => `${round}-${name}`
  const title = () => screen.queryAllByText(/^(Video|Photo), /).at(-1)?.props['children'] as string
  const saveButton = () => screen.getByRole('button', { name: /^(Save|Saving\.\.\.)$/ })

  beforeEach(() => {
    round++
    rmSync(OPENED, { recursive: true, force: true })
    put(OPENED, file('one.jpg'))
    put(OPENED, file('two.mp4'), 1)
    put(OPENED, file('three.jpg'), 2)
    whatsapp.folders.set('com.whatsapp', OPENED)
  })
  afterEach(() =>
    act(async () => {
      statusStore().setState({ kind: 'all' })
      void goBack()
    }),
  )

  async function layOut() {
    if (screen.queryByTestId('videos')) return
    await fireEvent(screen.getByTestId('watch'), 'layout', { nativeEvent: { layout: SCREEN } })
  }
  /** The newest of this kind. */
  async function openOne(name: RegExp) {
    await act(async () => void (await fireEvent.press(screen.getAllByRole('button', { name })[0]!)))
    await layOut()
    await fireEvent(pages(), 'layout', { nativeEvent: { layout: SCREEN } })
    await fireEvent(pages(), 'contentSizeChange', 400, 2400)
  }
  async function swipeTo(at: number) {
    const nativeEvent = {
      contentOffset: { x: 0, y: at * SCREEN.height },
      contentSize: { width: SCREEN.width, height: 3 * SCREEN.height },
      layoutMeasurement: SCREEN,
    }
    await fireEvent.scroll(pages(), { nativeEvent })
    await fireEvent(pages(), 'momentumScrollEnd', { nativeEvent })
  }

  it('opens it among the others, and copies nothing by that', async () => {
    const before = [readdirSync(SAVED).length, (await history()).length]
    await open()
    await openOne(/^Video, /)
    expect(title()).toMatch(/^Video, /)
    expect(players.find(({ playing }) => playing)?.source).toBe(join(OPENED, file('two.mp4')))
    expect(screen.getByText('Ask the person who posted it before you share it.')).toBeOnTheScreen()
    await swipeTo(2)
    expect(title()).toMatch(/^Photo, /)
    expect([readdirSync(SAVED).length, (await history()).length]).toEqual(before)
    // Nothing was chosen, and Back leads to the same page.
    await act(async () => void goBack())
    expect(names()).toHaveLength(3)
    expect(screen.queryByText(/chosen/)).toBeNull()
  })

  it('follows the filter of the page', async () => {
    await open()
    await press('Photos')
    await openOne(/^Photo, /)
    expect(shownKinds()).toEqual(['photo', 'photo'])
    await act(async () => void goBack())
    expect(screen.getByRole('button', { name: 'Photos' })).toBeSelected()
    expect(names()).toHaveLength(2)
  })

  it('saves it there once, and the user stays', async () => {
    await open()
    await openOne(/^Video, /)
    const before = (await history()).length
    await act(async () => void (await fireEvent.press(saveButton())))
    // Then it can be marked, shared and sorted, like every saved video.
    const heart = await screen.findByRole('togglebutton', { name: 'Favourite' })
    expect(screen.getByText('Saved 1 file. It is under Saved.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
    for (const name of ['Share', 'Collections', 'Options'])
      expect(screen.getByRole('button', { name })).toBeOnTheScreen()
    await act(async () => void (await fireEvent.press(heart)))
    await waitFor(() => expect(heart).toHaveProp('accessibilityState', { checked: true }))
    expect((await history())[0]!.collections).toEqual([FAVOURITES.id])
    expect(title()).toMatch(/^Video, /)
    expect(await history()).toHaveLength(before + 1)
    await swipeTo(2)
    expect(saveButton()).toBeEnabled()
    expect(screen.queryByRole('togglebutton')).toBeNull()
  })

  it('says why it could not be saved, and lets the user try again', async () => {
    await open()
    await openOne(/^Video, /)
    phone.savingFails = 'ENOSPC: no space left on device'
    await act(async () => void (await fireEvent.press(saveButton())))
    phone.savingFails = null
    expect(await screen.findByText(/Not enough space on the phone/)).toBeOnTheScreen()
    expect(saveButton()).toBeEnabled()
  })

  it('goes on when WhatsApp removes it, and back to the page after the last one', async () => {
    await open()
    await openOne(/^Video, /)
    unlinkSync(join(OPENED, file('two.mp4')))
    await act(async () => void (await comeBack()))
    expect(await screen.findByText(/^This status is not there any more/)).toBeOnTheScreen()
    expect(title()).toMatch(/^Photo, /)
    for (const name of ['one.jpg', 'three.jpg']) unlinkSync(join(OPENED, file(name)))
    await act(async () => void (await comeBack()))
    expect(await screen.findByText(/There is nothing here yet/)).toBeOnTheScreen()
    expect(screen.getByText(/^This status is not there any more/)).toBeOnTheScreen()
  })

  it('says that it cannot play one, which can still be saved', async () => {
    await open()
    await openOne(/^Video, /)
    await act(async () => players[0]!.load({ isSupported: false, size: { width: 1, height: 1 } }))
    expect(
      await screen.findByText('This phone cannot play this video. You can still save it.'),
    ).toBeOnTheScreen()
    expect(saveButton()).toBeEnabled()
  })

  it('chooses once one is chosen, and Back takes the ticks away first', async () => {
    await open()
    phone.felt.length = 0
    await act(
      async () =>
        void (await fireEvent(screen.getByRole('button', { name: /^Video, / }), 'longPress')),
    )
    expect(phone.felt).toEqual(['hold'])
    expect(screen.getByText('1 chosen')).toBeOnTheScreen()
    await act(
      async () =>
        void (await fireEvent.press(screen.getAllByRole('button', { name: /^Photo, / })[0]!)),
    )
    expect(screen.getByText('2 chosen')).toBeOnTheScreen()
    await act(async () => void goBack())
    expect(screen.queryByText(/chosen/)).toBeNull()
    expect(names()).toHaveLength(3)
  })

  it('chooses all on the way of a finger that held one, and lets them go again', async () => {
    await open()
    const tile = screen.getAllByRole('button', { name: /^(Photo|Video), / })[0]!
    await act(async () => void (await fireEvent(tile, 'longPress')))
    // Five stand beside each other on a screen as wide as this one.
    const move = (pageX: number) =>
      act(
        async () => void (await fireEvent(tile, 'touchMove', { nativeEvent: { pageX, pageY: 9 } })),
      )
    await move(250)
    expect(screen.getByText('3 chosen')).toBeOnTheScreen()
    await move(100)
    expect(screen.getByText('2 chosen')).toBeOnTheScreen()
    await act(async () => void (await fireEvent(tile, 'touchEnd')))
    await move(250)
    expect(screen.getByText('2 chosen')).toBeOnTheScreen()
    await act(async () => void goBack())
  })
})
