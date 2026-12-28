import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import type { ReactElement } from 'react'
import { Animated, StyleSheet, type ViewStyle } from 'react-native'
import { isToned } from '@/pages/page-ground'
import { Button } from '@/ui/button'
import { Choice } from '@/ui/choice'
import { Beneath, COLOURS } from '@/ui/colours'
import { Entry } from '@/ui/rows/entry'
import { Group, RowBox, Rows } from '@/ui/rows/group'
import { SwitchLine } from '@/ui/rows/line'
import { LineButton } from '@/ui/rows/line-button'
import { useMotionStore } from '@/ui/motion'
import { Text } from '@/ui/text'

const nothing = () => undefined
const styleOf = (part: { props: Record<string, unknown> }): ViewStyle =>
  StyleSheet.flatten(part.props['style'] as ViewStyle) ?? {}
/** All corners in it, from the outside to the inside. */
const corners = (part = screen.root!) =>
  [part, ...part.queryAll(() => true)]
    .map((one) => styleOf(one).borderRadius)
    .filter((radius) => typeof radius === 'number')
const at = { nativeEvent: { pageX: 5, pageY: 5, touches: [], timestamp: 0 }, persist: nothing }
const LONG = 'It goes on for a while, because there is a lot to say about it. '.repeat(3)

beforeEach(() => useMotionStore.setState({ hasMotion: false }))
afterEach(() => useMotionStore.setState({ hasMotion: null }))

it('rounds a group on the outside, and a row that stands alone as a whole', async () => {
  await render(
    <Group title="Saving">
      <LineButton name="Quality" value="Best" onPress={nothing} />
      <LineButton name="Presets" onPress={nothing} />
    </Group>,
  )
  expect(corners()).toEqual([16, 4, 4])
  expect(screen.getByRole('header')).toHaveTextContent('Saving')
  await screen.rerender(<LineButton name="Quality" onPress={nothing} />)
  expect(corners()).toEqual([16])
})

it('says what is chosen below the name, and both to a screen reader', async () => {
  await render(<LineButton name="Quality" value="Best" onPress={nothing} />)
  const row = screen.getByRole('button', { name: 'Quality: Best' })
  expect(within(row).getAllByText(/./)).toHaveLength(2)
  expect(styleOf(row).minHeight).toBe(56)
  await screen.rerender(<LineButton name="Quality" value="" onPress={nothing} />)
  expect(within(screen.getByRole('button', { name: 'Quality' })).getAllByText(/./)).toHaveLength(1)
})

it('answers a finger with rounder corners, but not one that only wants to scroll', async () => {
  jest.useFakeTimers()
  useMotionStore.setState({ hasMotion: true })
  const spring = jest.spyOn(Animated, 'spring')
  await render(
    <Rows>
      <LineButton name="Quality" onPress={nothing} />
    </Rows>,
  )
  const row = screen.getByRole('button')
  await act(async () => void (await fireEvent(row, 'responderGrant', at)))
  expect(screen.queryByTestId('pressed')).toBeNull()
  await act(async () => void jest.advanceTimersByTime(100))
  expect(styleOf(screen.getByTestId('pressed')).backgroundColor).toBe(COLOURS.foreground[0])
  expect(spring.mock.calls.at(-1)![1]).toMatchObject({ toValue: 16 })
  spring.mockRestore()
  // A keyboard sees the same corners, so that the group does not cut its outline.
  await fireEvent(row, 'focus', { nativeEvent: {} })
  expect(styleOf(screen.getByTestId('focus-ring'))).toMatchObject({ borderRadius: 16, top: 0 })
  jest.useRealTimers()
})

describe('a row with a switch', () => {
  const change = jest.fn()
  beforeEach(() => change.mockClear())

  it('switches as a whole if a short text says what it means', async () => {
    await render(<SwitchLine name="Sounds" note="You hear it." isOn={false} onChange={change} />)
    const row = screen.getByRole('switch', { name: 'Sounds' })
    expect(row).not.toBeChecked()
    expect(row.props['accessibilityHint']).toBe('You hear it.')
    expect(within(row).getByText('You hear it.')).toBeOnTheScreen()
    expect(screen.queryByRole('button')).toBeNull()
    await fireEvent.press(row)
    expect(change).toHaveBeenCalledWith(true)
  })

  it.each([
    ['a long text', LONG, null],
    ['something to choose', 'You hear it.', <Button children="Play" />],
  ])('has two parts if it has %s', async (_name, note, more) => {
    await render(<SwitchLine name="Sounds" note={note} isOn onChange={change} children={more} />)
    expect(screen.queryByText(note)).toBeNull()
    await fireEvent.press(screen.getByRole('switch', { name: 'Sounds' }))
    expect(change).toHaveBeenCalledWith(false)
    await fireEvent.press(screen.getByRole('button', { name: 'What it means: Sounds' }))
    expect(screen.getByText(note.trim())).toBeOnTheScreen()
    expect(change).toHaveBeenCalledTimes(1)
  })
})

it('shows a second button on every ground', async () => {
  const button = <Button testID="button" children="Go" />
  const seen = async (part: ReactElement) => {
    await render(part)
    const all = screen.getByTestId('button').queryAll((one) => !!styleOf(one).backgroundColor)
    return styleOf(all[0]!).backgroundColor
  }
  expect(await seen(button)).toBe(COLOURS.muted[0])
  expect(await seen(<Beneath value="toned">{button}</Beneath>)).toBe(COLOURS.row[0])
  expect(await seen(<RowBox>{button}</RowBox>)).toBe(`${COLOURS.foreground[0]}14`)
})

it('keeps two buttons of an entry in view, and the others one press further', async () => {
  const run = jest.fn()
  const deeds = ['Look', 'Pause', 'Change'].map((name) => ({ name, run: () => void run(name) }))
  await render(<Entry title="Boats" deeds={[null, ...deeds]} children={null} />)
  expect(screen.getByRole('button', { name: 'Look: Boats' })).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Pause: Boats' })).toBeOnTheScreen()
  expect(screen.queryByRole('button', { name: 'Change: Boats' })).toBeNull()
  await fireEvent.press(screen.getByRole('button', { name: 'More: Boats' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Change: Boats' }))
  expect(run.mock.calls).toEqual([['Change']])
  await screen.rerender(<Entry title="Boats" deeds={deeds.slice(1)} children={null} />)
  expect(screen.queryByRole('button', { name: 'More: Boats' })).toBeNull()
})

it('makes ticks and radio buttons rows of their group', async () => {
  const choose = jest.fn()
  const choice = (
    <Choice isMany isChosen onChoose={choose}>
      <Text>Subtitles</Text>
    </Choice>
  )
  await render(<Rows>{choice}</Rows>)
  const row = screen.getByRole('checkbox', { name: 'Subtitles' })
  expect(row).toBeChecked()
  expect(styleOf(row).minHeight).toBe(56)
  await fireEvent.press(row)
  expect(choose).toHaveBeenCalledTimes(1)
  // Alone it stands on the ground of the page.
  await screen.rerender(choice)
  expect(corners()).toEqual([4, 4])
})

it('gives the toned ground to the pages that have groups', () => {
  expect(isToned('settings')).toBe(true)
  expect(isToned('lists')).toBe(true)
  expect(isToned('parts')).toBe(false)
  expect(isToned('text')).toBe(false)
})
