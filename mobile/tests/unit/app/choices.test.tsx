import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Animated, StyleSheet, View, type ViewStyle } from 'react-native'
import { Chips } from '@/ui/chips'
import { Choice } from '@/ui/choice'
import { chipsThatFit } from '@/ui/chips-that-fit'
import { COLOURS } from '@/ui/colours'
import { Connected } from '@/ui/connected'
import { useMotionStore } from '@/ui/motion'
import { Rows } from '@/ui/rows/group'
import { Switch } from '@/ui/switch'
import { Text } from '@/ui/text'

type Answer = (x: number, y: number, width: number, height: number) => void
interface Drawn {
  props: { accessibilityLabel?: string }
  measureInWindow(answer: Answer): void
}
/** How wide the line is, and each button in it. They stand beside each other from its start. */
let room = 350
let each = 60
const drawn = View.prototype as unknown as Drawn
const before = drawn.measureInWindow
beforeEach(() => {
  ;[room, each] = [350, 60]
  useMotionStore.setState({ hasMotion: false })
  drawn.measureInWindow = function (this: Drawn, answer) {
    if (this.props.accessibilityLabel === 'Show') answer(20, 0, room, 48)
    else answer(20 + room - 70, 0, each, 48)
  }
})
afterEach(() => {
  drawn.measureInWindow = before
  useMotionStore.setState({ hasMotion: null })
  jest.restoreAllMocks()
})

const styleOf = (part: { props: Record<string, unknown> }): ViewStyle =>
  StyleSheet.flatten(part.props['style'] as ViewStyle) ?? {}
/** The corners at the start and at the end of the ground below some words. */
const endsOf = (words: string) => {
  const ground = screen.getByText(words).parent!
  const { borderTopStartRadius: start, borderTopEndRadius: end } = styleOf(ground)
  return [start, end].map(Number)
}
const named = (...words: string[]) => words.map((label) => ({ value: label, label }))
const change = jest.fn()
beforeEach(() => change.mockClear())
const connected = (chosen: string, choices = named('All', 'Videos', 'Sound')) => (
  <Connected label="Show" choices={choices} chosen={chosen} onChange={change} />
)
const chips = (chosen: string | null, choices = named('Everything', 'Boats', 'Hills', 'Kites')) => (
  <Chips label="Show" choices={choices} chosen={chosen} onChange={change} />
)

describe('connected buttons', () => {
  it('make the chosen one round, and the others only where the group ends', async () => {
    await render(connected('Videos'))
    expect(screen.getByLabelText('Show').props['accessibilityRole']).toBe('radiogroup')
    expect(endsOf('All')).toEqual([20, 8])
    expect(endsOf('Videos')).toEqual([20, 20])
    expect(endsOf('Sound')).toEqual([8, 20])
    expect(screen.getByRole('radio', { name: 'Videos' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'All' })).not.toBeChecked()
    expect(styleOf(screen.getByText('Videos').parent!).backgroundColor).toBe(COLOURS.foreground[0])
    await fireEvent.press(screen.getByRole('radio', { name: 'All' }))
    expect(change.mock.calls).toEqual([['All']])
  })

  it('spring to their new shape, and are there at once with less motion', async () => {
    const spring = jest.spyOn(Animated, 'spring')
    await render(connected('All'))
    await screen.rerender(connected('Videos'))
    expect(spring).not.toHaveBeenCalled()
    await act(async () => useMotionStore.setState({ hasMotion: true }))
    await screen.rerender(connected('Sound'))
    // Videos loses its round ends, and Sound gets one at its start.
    expect(spring.mock.calls.map(([, { toValue }]) => toValue)).toEqual([8, 8, 20])
  })

  it('become rows below each other where the words do not fit, and with more than five', async () => {
    each = 90
    await render(connected('All'))
    expect(styleOf(screen.getByRole('radio', { name: 'Videos' })).minHeight).toBe(56)
    expect(screen.getByRole('radio', { name: 'All' })).toBeChecked()
    await fireEvent.press(screen.getByRole('radio', { name: 'Sound' }))
    expect(change.mock.calls).toEqual([['Sound']])
    each = 60
    await screen.rerender(connected('1', named('1', '2', '3', '4', '5')))
    expect(styleOf(screen.getByRole('radio', { name: '1' })).minHeight).toBe(48)
    await screen.rerender(connected('1', named('1', '2', '3', '4', '5', '6')))
    expect(styleOf(screen.getByRole('radio', { name: '1' })).minHeight).toBe(56)
  })
})

describe('a switch', () => {
  /** How far its knob is, and how large. */
  const knob = () => {
    const [place, size] = styleOf(screen.getByTestId('knob')).transform as unknown as [
      { translateX: number },
      { scale: number },
    ]
    return [Number(place.translateX), Math.round(Number(size.scale) * 28)]
  }
  const sound = (isOn: boolean) => <Switch label="Sound" isOn={isOn} onChange={change} />

  it('has a small knob when it is off, and a large one when it is on', async () => {
    await render(sound(false))
    expect(knob()).toEqual([0, 16])
    expect(screen.getByRole('switch', { name: 'Sound' })).not.toBeChecked()
    await fireEvent.press(screen.getByRole('switch'))
    expect(change.mock.calls).toEqual([[true]])
    await screen.unmount()
    await render(sound(true))
    expect(knob()).toEqual([20, 24])
    expect(screen.getByRole('switch', { name: 'Sound' })).toBeChecked()
  })

  it('has its largest knob below a finger, and springs from one size to the next', async () => {
    jest.useFakeTimers()
    useMotionStore.setState({ hasMotion: true })
    const spring = jest.spyOn(Animated, 'spring')
    jest.spyOn(Animated, 'timing').mockReturnValue({ start: jest.fn() } as never)
    const wanted = () => spring.mock.calls.map(([, { toValue }]) => toValue)
    await render(sound(false))
    const at = { nativeEvent: { pageX: 5, pageY: 5, touches: [], timestamp: 0 }, persist: change }
    await act(async () => void (await fireEvent(screen.getByRole('switch'), 'responderGrant', at)))
    expect(wanted()).toContain(28)
    await act(async () => {
      await fireEvent(screen.getByRole('switch'), 'responderTerminate', at)
      jest.advanceTimersByTime(150)
    })
    expect(wanted()).toContain(16)
    spring.mockClear()
    await screen.rerender(sound(true))
    expect(wanted()).toEqual([1, 24])
    jest.useRealTimers()
  })
})

describe('a tick or a radio button', () => {
  const choice = (isChosen: boolean) => (
    <Rows>
      <Choice isChosen={isChosen} onChoose={change}>
        <Text>Boats</Text>
      </Choice>
    </Rows>
  )

  it('shows on the whole row that it is chosen', async () => {
    const ground = () => styleOf(screen.getByText('Boats').parent!)
    await render(choice(false))
    expect(ground().backgroundColor).toBe(COLOURS.muted[0])
    expect(Number(ground().borderRadius)).toBe(4)
    await screen.unmount()
    await render(choice(true))
    expect(ground().backgroundColor).toBe(COLOURS.chosen[0])
    expect(Number(ground().borderRadius)).toBe(16)
  })

  it.each([true, false])('grows with the spring, with animations: %s', async (hasMotion) => {
    useMotionStore.setState({ hasMotion })
    const spring = jest.spyOn(Animated, 'spring')
    const put = jest.spyOn(Animated.Value.prototype, 'setValue')
    await render(choice(false))
    expect(Number(styleOf(screen.getByTestId('mark')).opacity)).toBe(0)
    await screen.rerender(choice(true))
    const wanted = spring.mock.calls.map(([, { toValue }]) => toValue)
    // The mark, and the corners of the row. Without motion, the mark is also there at once.
    expect(wanted).toEqual(hasMotion ? [1, 16] : [])
    if (!hasMotion) expect(put.mock.calls).toEqual([[1], [1], [16]])
  })
})

describe('chips', () => {
  it('give the chosen one its colour and a round shape', async () => {
    await render(chips('Boats'))
    const ground = (words: string) => styleOf(screen.getByText(words).parent!)
    expect(ground('Boats').backgroundColor).toBe(COLOURS.chosen[0])
    expect(Number(ground('Boats').borderRadius)).toBe(16)
    expect(ground('Hills').backgroundColor).toBeUndefined()
    expect(Number(ground('Hills').borderRadius)).toBe(12)
    expect(screen.getByRole('button', { name: 'Boats' })).toBeSelected()
    await fireEvent.press(screen.getByRole('button', { name: 'Hills' }))
    expect(change.mock.calls).toEqual([['Hills']])
  })

  it('keep two lines in view, and say how many more there are', async () => {
    each = 140
    await render(chips('Kites', named('Everything', 'Boats', 'Hills', 'Kites', 'Trains', 'Walks')))
    const names = () =>
      screen.getAllByRole('button').map((chip) => chip.props['accessibilityState'])
    expect(names()).toHaveLength(4)
    // The chosen one is always in view, and it is not the last one here.
    expect(screen.getByRole('button', { name: 'Kites' })).toBeSelected()
    expect(screen.queryByRole('button', { name: 'Trains' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: '3 more' }))
    expect(screen.getByRole('button', { name: 'Trains' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Show fewer' }))
    expect(screen.queryByRole('button', { name: 'Trains' })).toBeNull()
  })

  it('fit as many as there is room for', () => {
    expect(chipsThatFit([100, 100, 100], 320, 90)).toEqual([0, 1, 2])
    expect(chipsThatFit([100, 100, 100, 100, 100, 100], 320, 90)).toEqual([0, 1, 2, 3, 4, 5])
    expect(chipsThatFit(Array(7).fill(100), 320, 90)).toEqual([0, 1, 2, 3, 4])
    expect(chipsThatFit(Array(7).fill(100), 320, 90, 6)).toEqual([0, 1, 2, 3, 6])
    // One that is wider than the line has a line of its own.
    expect(chipsThatFit([400, 400, 400], 320, 90)).toEqual([0])
    expect(chipsThatFit([400, 400, 400], 320, 90, 2)).toEqual([2])
    expect(chipsThatFit([], 320, 90)).toEqual([])
  })
})
