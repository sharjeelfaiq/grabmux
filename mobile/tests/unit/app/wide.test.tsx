import type { HistoryList } from '@shared/api'
import { useUndoStore } from '@shared/ui/common/undo-store'
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { AccessibilityInfo, Dimensions, ScrollView, StyleSheet, type ViewStyle } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import { whatsapp } from '../../native/statuses'
import { linkField, openTab } from '../screens'

// The whole app on a phone that is turned, on a foldable and on a tablet.
const options = { version: '1.0.0', isRelease: false, databaseName: 'wide.db' }
globalThis.grabmux = startBackend(options).client
const { App } = jest.requireActual<typeof import('@/app')>('@/app')
const { useAppStore } = jest.requireActual<typeof import('@shared/ui/app/app-store')>(
  '@shared/ui/app/app-store',
)
const { useChoiceStore } = jest.requireActual<typeof import('@shared/ui/saved/choice-store')>(
  '@shared/ui/saved/choice-store',
)
const { useDownloadStore } = jest.requireActual<
  typeof import('@shared/ui/downloads/download-store')
>('@shared/ui/downloads/download-store')
const { showPart } = jest.requireActual<typeof import('@/features/app/place-store')>(
  '@/features/app/place-store',
)

const saved: HistoryList = ['Kites', 'Owls', 'Bread'].map((title, id) => ({
  ...{ id, videoId: `made_up_00${id}`, title, quality: { kind: 'best' } },
  ...{ file: `content://${id}#${id}.mp4`, finishedAt: 1, durationSeconds: 60, bytes: 5 },
}))

const usual = Dimensions.get('window')
const show = ([width, height]: readonly [number, number]) =>
  act(() => {
    const window = { width, height, fontScale: 1, scale: 2 }
    Dimensions.set({ window, screen: window })
  })
const UPRIGHT = [390, 800] as const
const SIDEWAYS = [844, 390] as const
const FOLDABLE = [673, 841] as const
const TABLET = [1200, 800] as const
type Window = readonly [number, number]

/** Where the app has moved a page by itself. */
const scrolledTo: number[] = []
const at = (y: number) => ({
  nativeEvent: { contentOffset: { x: 0, y }, layoutMeasurement: { width: 390, height: 700 } },
})

async function start(window: Window) {
  // Everything is at its end at once.
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true)
  jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation((to) => {
    const { y } = to as { y?: number }
    if (y !== undefined) scrolledTo.push(y)
  })
  whatsapp.installed = ['com.whatsapp']
  jest.spyOn(grabmux, 'getHistory').mockResolvedValue(saved)
  await show(window)
  await useAppStore.getState().confirmNotice()
  await act(() => showPart('saved'))
  await render(<App />)
  await screen.findByRole('header', { name: 'Saved' })
  await screen.findByText('Kites')
}
afterEach(async () => {
  await act(() => {
    useAppStore.getState().openPage('home')
    useUndoStore.getState().close()
    useChoiceStore.getState().end()
  })
  await show([usual.width, usual.height])
})
const styleOf = (part: ReturnType<typeof screen.getByTestId> | null) =>
  StyleSheet.flatten(part?.props['style'] as ViewStyle) ?? {}
const names = () =>
  screen.queryAllByRole('tab').map(({ props }) => props.accessibilityLabel as string)
const heightOfBar = () => styleOf(screen.getByTestId('bar')).height

it('has the parts at the bottom of a phone, and at the left edge of a wide window', async () => {
  await start(UPRIGHT)
  const words = names()
  expect(words).toHaveLength(3)
  expect(heightOfBar()).toBe(64)
  await show([599, 841])
  expect(heightOfBar()).toBe(64)
  for (const window of [[600, 841], FOLDABLE, TABLET] as const) {
    await show(window)
    expect(screen.queryByTestId('bar')).toBeNull()
    // Nothing covers the end of the page.
    expect(screen.queryByTestId('fade')).toBeNull()
    expect(styleOf(screen.getByTestId('rail')).width).toBe(96)
    expect(names()).toEqual(words)
  }
  expect(screen.getAllByRole('button', { name: 'Paste' })).toHaveLength(1)
  await openTab('Downloading')
  expect(screen.getByRole('tab', { selected: true }).props.accessibilityLabel).toBe('Downloading')
})

it('joins the bar to the edges, with Paste between the parts and all of them as wide', async () => {
  await start(UPRIGHT)
  // Behind Android's own line or buttons, and below the page.
  const [behind, bar] = screen.getAllByTestId('bar-ground').map(styleOf)
  expect(behind).toMatchObject({ position: 'absolute', left: 0, right: 0, bottom: 0, height: 65 })
  expect(bar!.position).toBeUndefined()
  for (const ground of [behind, bar]) {
    expect(ground).toMatchObject({ borderTopWidth: 1, backgroundColor: behind!.backgroundColor })
    expect(ground).not.toHaveProperty('borderRadius')
    expect(ground).not.toHaveProperty('elevation')
  }
  expect(screen.queryByTestId('fade')).toBeNull()
  const inBar = () =>
    within(screen.getByTestId('bar'))
      .getAllByRole(/^(tab|button)$/)
      .map((one) => [one.props['accessibilityLabel'] as string, styleOf(one).flex])
  const all = (...names: string[]) => names.map((name) => [name, 1])
  expect(inBar()).toEqual(all('Saved', 'WhatsApp Status', 'Paste', 'Downloading'))
  await show(SIDEWAYS)
  expect(inBar()).toHaveLength(4)
  await show(TABLET)
  expect(screen.queryByTestId('bar-ground')).toBeNull()
  await show(UPRIGHT)
  await act(() => useAppStore.getState().openPage('settings'))
  expect(screen.queryAllByTestId('bar-ground')).toHaveLength(0)
})

it('has a low bar on a phone on its side, with the word beside the icon', async () => {
  await start(SIDEWAYS)
  expect(heightOfBar()).toBe(48)
  expect(styleOf(screen.getByRole('tab', { name: 'Saved' })).flexDirection).toBe('row')
  // Half of an upright screen is low too, but there the words would not fit.
  await show([390, 420])
  expect(heightOfBar()).toBe(64)
})

it('has only one line above the low bar', async () => {
  await start(SIDEWAYS)
  await act(() => {
    useChoiceStore.getState().choose(['saved-1'])
    const undo = () => Promise.resolve()
    useUndoStore.getState().offer({ from: 'history', titles: ['Bread'], undo })
  })
  const chosen = () => screen.queryByText(/^1 chosen/)
  expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy()
  expect(chosen()).toBeNull()
  // Upright, there is room for both.
  await show(UPRIGHT)
  expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy()
  expect(chosen()).toBeTruthy()
  await show(SIDEWAYS)
  await act(() => useUndoStore.getState().close())
  expect(chosen()).toBeTruthy()
})

it('moves the mark down the column, and across the bar', async () => {
  await start(FOLDABLE)
  const box = { x: 0, y: 0, width: 577, height: 800 }
  await fireEvent(screen.getByTestId('parts').parent!, 'layout', {
    nativeEvent: { layout: box },
  })
  const tell = async (step: { x: number; y: number }, size: { width: number; height: number }) => {
    for (const [index, name] of names().entries()) {
      const layout = { x: index * step.x, y: index * step.y, ...size }
      await fireEvent(screen.getByRole('tab', { name }), 'layout', { nativeEvent: { layout } })
    }
  }
  const markAt = () => {
    const { transform, width, height } = styleOf(screen.getByTestId('bar-mark'))
    return Object.assign({ width, height }, ...(transform as object[])) as object
  }
  await tell({ x: 0, y: 72 }, { width: 96, height: 64 })
  await openTab('Downloading')
  expect(markAt()).toEqual({ width: 56, height: 32, translateX: 20, translateY: 2 * 72 + 4 })
  // Around the icon and the word.
  await show(SIDEWAYS)
  await tell({ x: 150, y: 0 }, { width: 150, height: 48 })
  expect(markAt()).toEqual({ width: 150, height: 40, translateX: 300, translateY: 4 })
  // Here the bar is drawn after the parts, so a mark that moves too early stays behind.
  await openTab('Saved')
  expect(markAt()).toMatchObject({ translateX: 0 })
})

it('gives all pictures the same size as soon as there is room', async () => {
  await start(UPRIGHT)
  const shareOf = () => styleOf(screen.getByTestId('spot saved-0')).width
  expect(shareOf()).toBeUndefined()
  const room = (width: number) =>
    fireEvent(screen.getByTestId('parts').parent!, 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width, height: 800 } },
    })
  await show(FOLDABLE)
  await room(577)
  expect(shareOf()).toBe('50%')
  await show(TABLET)
  await room(1104)
  expect(shareOf()).toBe('20%')
})

describe('Settings', () => {
  const GROUPS = ['Saving', 'Internet', 'App', 'Lists', 'Help']
  /** Those whose lines can be seen. */
  const shown = () => GROUPS.filter((name) => screen.queryByRole('header', { name }))
  const page = () => screen.getByTestId('page settings')
  /** Android draws the groups below each other, each 500 high, and tells where they are. */
  async function draw() {
    for (const [index, name] of GROUPS.entries()) {
      const layout = { x: 0, y: index * 500, width: 350, height: 480 }
      const group = screen.queryByTestId(`group ${name}`)
      if (group) await fireEvent(group, 'layout', { nativeEvent: { layout } })
    }
  }
  async function open(window: Window) {
    await start(window)
    await act(() => {
      useAppStore.setState({ settingsGroup: 'Saving' })
      useAppStore.getState().openPage('settings')
    })
    await draw()
    scrolledTo.length = 0
  }

  it('shows one group below the other on a phone, and only the open one in a wide window', async () => {
    await open(UPRIGHT)
    expect(shown()).toEqual(GROUPS)
    expect(names()).not.toContain('Saving')
    await show(TABLET)
    expect(shown()).toEqual(['Saving'])
    await fireEvent.press(screen.getByRole('tab', { name: 'Lists' }))
    expect(shown()).toEqual(['Lists'])
    expect(screen.getByRole('tab', { selected: true, name: 'Lists' })).toBeTruthy()
  })

  it('opens the group that was in view, and goes to the open one when the window gets narrow', async () => {
    await open(UPRIGHT)
    await fireEvent.scroll(page(), at(1000))
    await show(TABLET)
    expect(shown()).toEqual(['App'])
    expect(scrolledTo).toEqual([0])
    await fireEvent.press(screen.getByRole('tab', { name: 'Lists' }))
    scrolledTo.length = 0
    await show(UPRIGHT)
    await draw()
    expect(shown()).toEqual(GROUPS)
    expect(scrolledTo.at(-1)).toBe(1500)
  })

  it('keeps an open panel and what was typed in it', async () => {
    await open(UPRIGHT)
    await fireEvent(screen.getByTestId('group Internet'), 'touchStart')
    await fireEvent.press(screen.getByRole('button', { name: /^Speed limit/ }))
    await fireEvent.changeText(screen.getByLabelText('Speed limit, in MB per second'), '2.5')
    for (const window of [TABLET, SIDEWAYS, FOLDABLE, UPRIGHT]) {
      await show(window)
      expect(screen.getByLabelText('Speed limit, in MB per second').props['value']).toBe('2.5')
    }
    await show(TABLET)
    expect(useAppStore.getState().settingsGroup).toBe('Internet')
  })
})

it('keeps the words of a search while the phone is turned', async () => {
  await start(UPRIGHT)
  await fireEvent.changeText(await linkField(), 'night sky')
  for (const window of [SIDEWAYS, TABLET, UPRIGHT]) {
    await show(window)
    expect(screen.getByLabelText('Video link').props['value']).toBe('night sky')
  }
})

describe('Downloading', () => {
  async function open(window: Window) {
    await start(window)
    await openTab('Downloading')
    await act(() =>
      useDownloadStore.setState({
        download: { status: 'idle', note: 'The download was stopped.' },
      }),
    )
    await screen.findByText('The download was stopped.')
  }
  const sides = () => styleOf(screen.getByTestId('columns'))
  afterEach(() => act(() => useDownloadStore.setState({ download: { status: 'idle' } })))

  it('has two columns when a wide window has something for both', async () => {
    await open(FOLDABLE)
    expect(sides()).toMatchObject({ alignSelf: 'center', maxWidth: 720 })
    await show(TABLET)
    expect(sides().flexDirection).toBe('row')
    // With nothing at the left, one column stands in the middle.
    await act(() => useDownloadStore.setState({ download: { status: 'idle' } }))
    expect(sides()).toMatchObject({ alignSelf: 'center', maxWidth: 720 })
  })

  it('stays at the same video when what waits goes beside the picture, and back', async () => {
    await open(UPRIGHT)
    const page = screen.getByTestId('page downloading')
    const drawWaiting = (y: number) =>
      fireEvent(screen.getByTestId('what waits'), 'layout', {
        nativeEvent: { layout: { x: 0, y, width: 390, height: 2000 } },
      })
    await drawWaiting(500)
    await fireEvent.scroll(page, at(1200))
    scrolledTo.length = 0
    await show(TABLET)
    await drawWaiting(0)
    expect(scrolledTo).toEqual([700])
    await fireEvent.scroll(page, at(700))
    await show(UPRIGHT)
    await drawWaiting(500)
    expect(scrolledTo).toEqual([700, 1200])
  })
})
