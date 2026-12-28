import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { GrabmuxApi } from '@shared/api'
import { REPORT_EVERY_MS } from '@shared/facts/downloads/pace'
import type { Page } from '@shared/ui/app/app-store'
import { depthOf } from '@shared/ui/common/way'
import {
  AccessibilityInfo,
  Animated,
  LayoutAnimation,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native'
import { Dialog } from '@/ui/dialog'
import { TIMES, watchMotion } from '@/ui/motion'
import { MovingPage, useWay, WayContext } from '@/ui/moving-page'
import { ProgressBar, WaitingLine } from '@/ui/progress'
import { Released } from '@/ui/released'
import { Sheet, SheetRoom } from '@/ui/sheet'
import { SoftPicture } from '@/ui/soft-picture'
import { Switch } from '@/ui/switch'
import { Text } from '@/ui/text'
import { useUnfolded } from '@/ui/unfolded'

const close = () => undefined
let stop: () => void
/** As with "Remove animations" of Android on or off. */
async function start(hasMotion: boolean) {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(!hasMotion)
  await act(async () => void (stop = watchMotion()))
}
afterEach(() => {
  stop()
  jest.restoreAllMocks()
})

/** The window that Android makes for what lies above the page. */
const above = () => screen.root!

describe.each([
  [true, 'fade'],
  [false, 'none'],
])('with animations: %s', (hasMotion, kind) => {
  beforeEach(() => start(hasMotion))

  it('opens a question', async () => {
    await render(
      <Dialog title="Clear the history?" onClose={close}>
        <Text>Yes</Text>
      </Dialog>,
    )
    expect(screen.getByText('Yes')).toBeTruthy()
    expect(above().type).toBe('Modal')
    expect(above().props['animationType']).toBe(kind)
  })

  it('keeps one window while its sheets change', async () => {
    const asked: string[] = []
    const room = (name: string) => (
      <SheetRoom>
        <Sheet key={name} label={name} onClose={() => asked.push(name)}>
          <Text>{name}</Text>
        </Sheet>
      </SheetRoom>
    )
    await render(room('Reading'))
    expect(above().props['animationType']).toBe(kind)
    const before = above()
    await screen.rerender(room('Video'))
    expect(above()).toBe(before)
    expect(screen.queryByText('Reading')).toBeNull()
    expect(screen.getByText('Video')).toBeTruthy()
    // The back button of the phone closes what is there now.
    await act(async () => (above().props['onRequestClose'] as () => void)())
    expect(asked).toEqual(['Video'])
  })

  it('brings a page in from the side where it lies', async () => {
    const Page = ({ page }: { page: Page }) => (
      <WayContext value={useWay(page, depthOf(page))}>
        <MovingPage key={page}>
          <Text>{page}</Text>
        </MovingPage>
      </WayContext>
    )
    const start = () => {
      const { opacity, transform } = StyleSheet.flatten<ViewStyle>(
        screen.root!.props['style'] as ViewStyle,
      )!
      return [opacity, (transform as { translateX: number }[])[0]!.translateX]
    }
    await render(<Page page="home" />)
    // The first page is just there.
    expect(start()).toEqual([1, 0])
    jest.useFakeTimers()
    await screen.rerender(<Page page="settings" />)
    expect(start()).toEqual(hasMotion ? [0, 24] : [1, 0])
    await screen.rerender(<Page page="about" />)
    expect(start()).toEqual(hasMotion ? [0, 24] : [1, 0])
    await screen.rerender(<Page page="settings" />)
    expect(start()).toEqual(hasMotion ? [0, -24] : [1, 0])
    jest.useRealTimers()
  })

  it('tells Android before the parts of the first page change', async () => {
    const tell = jest.spyOn(LayoutAnimation, 'configureNext').mockImplementation(() => undefined)
    // The stores ask the backend as soon as they are loaded.
    globalThis.grabmux = new Proxy({} as GrabmuxApi, {
      get: (_target, name) =>
        String(name).startsWith('on') ? () => () => undefined : () => Promise.resolve(null),
    })
    const { moveParts } =
      jest.requireActual<typeof import('@/pages/moving-parts')>('@/pages/moving-parts')
    const { useQueueStore } = jest.requireActual<typeof import('@shared/ui/queue/queue-store')>(
      '@shared/ui/queue/queue-store',
    )
    const end = moveParts()
    const item = (id: number) => ({ id, state: 'waiting' })
    const change = (...ids: number[]) =>
      useQueueStore.setState({ queue: { items: ids.map(item) } as never })
    change(1, 2)
    expect(tell).toHaveBeenCalledTimes(hasMotion ? 1 : 0)
    change(2, 1)
    expect(tell).toHaveBeenCalledTimes(hasMotion ? 2 : 0)
    // Progress moves nothing else on the page.
    useQueueStore.setState({ progress: { jobId: 'job', report: {} } as never })
    change(2, 1)
    expect(tell).toHaveBeenCalledTimes(hasMotion ? 2 : 0)
    // News above the videos come or go.
    const { useOutageStore } = jest.requireActual<
      typeof import('@shared/ui/problems/outage-store')
    >('@shared/ui/problems/outage-store')
    useOutageStore.setState({ news: { isClosed: false } as never })
    expect(tell).toHaveBeenCalledTimes(hasMotion ? 3 : 0)
    useOutageStore.setState({ news: { isClosed: true } as never })
    expect(tell).toHaveBeenCalledTimes(hasMotion ? 4 : 0)
    end()
    change()
    expect(tell).toHaveBeenCalledTimes(hasMotion ? 4 : 0)
  })

  it('lets the rest give way when choices are opened', async () => {
    const tell = jest.spyOn(LayoutAnimation, 'configureNext').mockImplementation(() => undefined)
    const Choices = () => {
      const [isOpen, setIsOpen] = useUnfolded()
      return <Text onPress={() => setIsOpen(!isOpen)}>{isOpen ? 'Open' : 'Closed'}</Text>
    }
    await render(<Choices />)
    await fireEvent.press(screen.getByText('Closed'))
    expect(screen.getByText('Open')).toBeTruthy()
    expect(tell).toHaveBeenCalledTimes(hasMotion ? 1 : 0)
  })

  it('lets the bar of a download glide to each report', async () => {
    const glide = jest.spyOn(Animated, 'timing')
    const place = () => {
      const bar = screen.root!.children[0] as typeof screen.root
      const { transform } = StyleSheet.flatten<ViewStyle>(bar!.props['style'] as ViewStyle)!
      return Math.round((transform as { translateX: number }[])[0]!.translateX)
    }
    await render(<ProgressBar percent={10} />)
    await fireEvent(screen.root!, 'layout', { nativeEvent: { layout: { width: 200 } } })
    expect(place()).toBe(-180)
    await screen.rerender(<ProgressBar percent={50} />)
    // With motion it only sets out now, and Android moves it from here.
    expect(place()).toBe(hasMotion ? -180 : -100)
    const wanted = expect.objectContaining({ toValue: 50, duration: REPORT_EVERY_MS }) as object
    if (hasMotion) expect(glide).toHaveBeenLastCalledWith(expect.anything(), wanted)
    else expect(glide).not.toHaveBeenCalled()
    glide.mockClear()
    // The download has started again: the bar is there at once.
    const put = jest.spyOn(Animated.Value.prototype, 'setValue')
    await screen.rerender(<ProgressBar percent={0} />)
    expect(put).toHaveBeenCalledWith(0)
    expect(glide).not.toHaveBeenCalled()
  })

  it('lets the knob of a switch slide', async () => {
    const glide = jest.spyOn(Animated, 'timing')
    const put = jest.spyOn(Animated.Value.prototype, 'setValue')
    await render(<Switch label="Sound" isOn={false} onChange={() => undefined} />)
    const start = glide.mock.calls.length
    await screen.rerender(<Switch label="Sound" isOn onChange={() => undefined} />)
    expect(screen.getByRole('switch', { checked: true })).toBeTruthy()
    if (hasMotion) {
      const wanted = expect.objectContaining({ toValue: 1, duration: TIMES.short }) as object
      expect(glide).toHaveBeenLastCalledWith(expect.anything(), wanted)
    } else {
      expect(glide).toHaveBeenCalledTimes(start)
      expect(put).toHaveBeenLastCalledWith(1)
    }
  })

  it('answers a finger at once, and lets the colour go softly', async () => {
    const layers = () => screen.root!.children.length
    const ground = (isPressed: boolean) => (
      <View>
        <Released isPressed={isPressed} colour="#e2e5df" />
      </View>
    )
    await render(ground(false))
    expect(layers()).toBe(0)
    await screen.rerender(ground(true))
    // The button itself has the colour now.
    expect(layers()).toBe(0)
    await screen.rerender(ground(false))
    expect(layers()).toBe(hasMotion ? 1 : 0)
    await screen.rerender(ground(true))
    expect(layers()).toBe(0)
  })

  it('lets a picture appear when it is loaded', async () => {
    await render(<SoftPicture source={{ uri: 'file:///picture.jpg' }} />)
    expect(screen.root!.props['fadeDuration']).toBe(hasMotion ? TIMES.short : 0)
  })

  it('runs a line while it waits only with motion', async () => {
    await render(<WaitingLine />)
    expect(screen.toJSON() !== null).toBe(hasMotion)
  })
})
