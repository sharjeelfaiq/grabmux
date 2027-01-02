import type { HistoryList } from '@shared/api'
import { words } from '@shared/ui/common/words'
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { AccessibilityInfo, Dimensions, View } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import { useMotionStore } from '@/ui/motion'
import { lookForDrive } from '@/features/saved/share'
import { drive } from '../../native/backup'
import { phone } from '../../native/engine'

words.otherDevice = 'PC'
const options = { version: '1.2.0', isRelease: false, databaseName: 'send-line.db' }
globalThis.grabmux = startBackend(options).client
const { SavedMenu } = jest.requireActual<typeof import('@/features/saved/saved-menu')>(
  '@/features/saved/saved-menu',
)
const { useSendStore } = jest.requireActual<typeof import('@shared/ui/send/send-store')>(
  '@shared/ui/send/send-store',
)

type Item = HistoryList[number]
const VIDEO: Item = {
  ...{ id: 1, videoId: 'kites_00001', title: 'Kites', quality: { kind: 'best' } },
  ...{ file: 'content://1#Kites.mp4', finishedAt: 1, durationSeconds: 60, bytes: 7 },
}
const SOUND: Item = { ...VIDEO, quality: { kind: 'audio' }, file: 'content://1#Kites.m4a' }
const PHOTO: Item = { ...VIDEO, file: 'content://1#Kites.jpg', durationSeconds: null }
const STATUS: Item = { ...VIDEO, videoId: 'status:video.mp4' }
const parts = [1, 2].map((part) => ({ title: `Part ${part}`, file: `content://${part}`, bytes: 7 }))

const button = (name: string) => screen.queryByRole('button', { name })
const press = (name: string) =>
  act(async () => void (await fireEvent.press(screen.getByRole('button', { name }))))
const linesOf = (group: string) =>
  within(screen.getByLabelText(group))
    .getAllByRole('button')
    .map((one) => String(one.props['accessibilityLabel']).replace(': Kites', ''))
/** The back button of the phone, and Escape on a keyboard. */
const goBack = () =>
  act(async () => void (await fireEvent(screen.getAllByRole('button').at(-1)!, 'requestClose')))
const windows = () => screen.root!.queryAll(({ type }) => type === 'Modal')
const setWindow = (width: number, height: number) => {
  const size = { width, height, scale: 1, fontScale: 1 }
  jest.spyOn(Dimensions, 'get').mockReturnValue(size)
  return act(() => Dimensions.set({ window: size, screen: size }))
}
const openMenu = async (item: Item, hasDrive = true) => {
  drive.isThere = hasDrive
  await act(() => lookForDrive())
  await render(<SavedMenu item={item} canSelect />)
  await press('More: Kites')
}

beforeEach(async () => {
  phone.shared.length = 0
  jest.mocked(AccessibilityInfo.sendAccessibilityEvent).mockClear()
  await setWindow(390, 844)
})
afterEach(() => jest.restoreAllMocks())

const ALL = ['Share', 'Google Drive', 'Send to PC', 'Copy link']
const NO_DRIVE = ALL.filter((name) => name !== 'Google Drive')
describe.each([
  ['a video', VIDEO, true, ALL],
  ['a video without the app of Google Drive', VIDEO, false, NO_DRIVE],
  ['a sound', SOUND, true, ALL],
  ['a photo', PHOTO, true, ALL],
  // It came from another phone and has no address.
  ['a status', STATUS, true, ALL.slice(0, 3)],
  // Its files are given away one by one from their own list.
  ['a video in several files', { ...VIDEO, files: parts }, true, ALL.slice(2)],
])('for %s', (_name, item, hasDrive, ways) => {
  it('has one line Send, with everything that works for it behind it', async () => {
    await openMenu(item, hasDrive)
    expect(linesOf('Open and share').slice(0, 2)).toEqual(['Select', 'Send'])
    for (const name of ALL) expect(button(`${name}: Kites`)).toBeNull()
    await press('Send: Kites')
    expect(linesOf('Open and share')).toEqual(ways)
    expect(button('Delete file: Kites')).toBeNull()
  })
})

it('shows the only way in place of Send, and nothing where there is none', async () => {
  await openMenu({ ...VIDEO, bytes: null })
  expect(linesOf('Open and share')).toEqual(['Select', 'Copy link'])
  await screen.unmount()
  await openMenu({ ...STATUS, bytes: null })
  expect(linesOf('Open and share')).toEqual(['Select'])
})

it('says what is sent, also when its title is the word itself', async () => {
  await render(<SavedMenu item={{ ...VIDEO, title: 'Send' }} canSelect />)
  await press('More: Send')
  await press('Send: Send')
  expect(screen.getAllByText('Send')).toHaveLength(2)
  expect(screen.queryByText('Kites.mp4')).toBeNull()
})

it('sends to a PC that it has never met, and shares at once', async () => {
  await openMenu(VIDEO)
  await press('Send: Kites')
  await press('Send to PC: Kites')
  // The panel explains how to pair them.
  expect(useSendStore.getState()).toMatchObject({ isOpen: true, asked: [1] })
  expect(button('Back')).toBeNull()
  await press('More: Kites')
  // It begins with the menu again.
  await press('Send: Kites')
  await press('Share: Kites')
  expect(phone.shared).toEqual(['content://1 video/mp4'])
})

describe.each([
  ['a panel', 390, 844],
  ['beside its button on a small phone on its side', 640, 320],
])('in %s', (_name, width, height) => {
  beforeEach(async () => {
    await setWindow(width, height)
    const prototype = View.prototype as unknown as {
      measureInWindow: (tell: (...place: number[]) => void) => void
    }
    jest
      .spyOn(prototype, 'measureInWindow')
      .mockImplementation((tell) => tell(width - 60, 60, 48, 48))
  })

  it('is one level deep: Back leads to the menu, and a second one closes it', async () => {
    const heard = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockReturnValue()
    await openMenu(VIDEO)
    expect(screen.queryAllByTestId('menu')).toHaveLength(width < 600 ? 0 : 1)
    const [window] = windows()
    const send = button('Send: Kites')!
    expect(send.props['accessibilityHint']).toBe('Shows more choices')
    expect(heard).not.toHaveBeenCalled()

    await press('Send: Kites')
    // The screen reader goes to the first line, and later back to the one that led there.
    expect(heard).toHaveBeenCalledTimes(1)
    expect(button('Send: Kites')).toBeNull()
    await goBack()
    expect(button('Send: Kites')).toBeOnTheScreen()
    expect(heard).toHaveBeenCalledTimes(2)
    // All of this is in one window, so the page behind it never comes through.
    expect(windows()).toEqual([window])

    await press('Send: Kites')
    await press('Back')
    expect(button('Delete file: Kites')).toBeOnTheScreen()
    await goBack()
    expect(button('Select: Kites')).toBeNull()
    expect(button('More: Kites')).toBeOnTheScreen()
  })

  it('gives the focus of a keyboard to the first line and back, and never to a finger', async () => {
    const hasFocus = (name: string) => button(name)!.props['hasTVPreferredFocus'] as boolean
    await openMenu(VIDEO)
    await press('Send: Kites')
    expect(hasFocus('Share: Kites')).toBe(false)
    await goBack()
    expect(hasFocus('Send: Kites')).toBe(false)
    await fireEvent(button('Send: Kites')!, 'focus', { nativeEvent: {} })
    await press('Send: Kites')
    expect(hasFocus('Share: Kites')).toBe(true)
    expect(hasFocus('Copy link: Kites')).toBe(false)
    await goBack()
    expect(hasFocus('Send: Kites')).toBe(true)
  })

  it.each([true, false])('comes a short way from the side, with motion: %s', async (hasMotion) => {
    useMotionStore.setState({ hasMotion })
    jest.useFakeTimers()
    const starts = () =>
      JSON.stringify(screen.toJSON())
        .match(/"translateX":(-?\d+)/g)
        ?.filter((one) => !/:0$/.test(one)) ?? []
    // Nothing has a size here, and a sheet moves only once it has one.
    const prototype = View.prototype as unknown as {
      measure: (tell: (...box: number[]) => void) => void
    }
    jest
      .spyOn(prototype, 'measure')
      .mockImplementation((tell) => tell(0, 0, width, 200, 0, height - 200))
    await openMenu(VIDEO)
    expect(starts()).toEqual([])
    await press('Send: Kites')
    const deeper = starts()
    await goBack()
    const back = starts()
    jest.useRealTimers()
    useMotionStore.setState({ hasMotion: null })
    expect(deeper.length > 0).toBe(hasMotion)
    expect(back.length > 0).toBe(hasMotion)
    if (hasMotion)
      expect([Math.sign(+deeper[0]!.split(':')[1]!), Math.sign(+back[0]!.split(':')[1]!)]).toEqual([
        1, -1,
      ])
  })
})
