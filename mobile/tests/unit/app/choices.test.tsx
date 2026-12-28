import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Animated, StyleSheet, View, type ViewStyle } from 'react-native'
import { Chips } from '@/ui/chips'
import { chipsThatFit } from '@/ui/chips-that-fit'
import { COLOURS } from '@/ui/colours'
import { Connected } from '@/ui/connected'
import { useMotionStore } from '@/ui/motion'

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
