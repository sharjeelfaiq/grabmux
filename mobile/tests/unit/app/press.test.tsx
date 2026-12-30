import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { ReactElement } from 'react'
import {
  AccessibilityInfo,
  Animated,
  StyleSheet,
  useColorScheme,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { Button } from '@/ui/button'
import { Chips } from '@/ui/chips'
import { Choice } from '@/ui/choice'
import { COLOURS, ON_PICTURE, PRESSED_PICTURE } from '@/ui/colours'
import { Connected } from '@/ui/connected'
import { DarkButton } from '@/ui/above/dark-line'
import { Backdrop } from '@/ui/above/dialog'
import { CloseOnPicture, IconButton } from '@/ui/icon'
import { useMotionStore, watchMotion } from '@/ui/motion'
import { Pressable } from '@/ui/pressable'
import { Select } from '@/ui/select'
import { Switch } from '@/ui/switch'
import { Text } from '@/ui/text'

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(() => 'light'),
}))

const nothing = () => undefined
const choices = [
  { value: 1, label: 'Video' },
  { value: 2, label: 'Audio only' },
]

const styleOf = (id: string): ViewStyle =>
  StyleSheet.flatten(screen.getByTestId(id).props['style'] as ViewStyle) ?? {}
const at = { nativeEvent: { pageX: 5, pageY: 5, touches: [], timestamp: 0 }, persist: nothing }
type Pressed = Parameters<typeof fireEvent>[0]
const putDown = (part: Pressed) =>
  act(async () => void (await fireEvent(part, 'responderGrant', at)))
/** React Native shows every press for at least 130 ms, so that a short one is seen too. */
const letGo = (part: Pressed) =>
  act(async () => {
    await fireEvent(part, 'responderTerminate', at)
    jest.advanceTimersByTime(150)
  })
beforeEach(() => void jest.useFakeTimers())
afterEach(() => void jest.useRealTimers())
const reach = (part: Pressed) => fireEvent(part, 'focus', { nativeEvent: {} })

/** What it lies on, and how the light and the dark theme answer there. */
const parts: [name: string, part: ReactElement, layer: string][] = [
  ['the main button', <Button variant="default">Go</Button>, COLOURS['primary-foreground'][0]],
  ['a second button', <Button>Go</Button>, COLOURS.foreground[0]],
  ['a word', <Button variant="link">Go</Button>, COLOURS.foreground[0]],
  ['a button that is on', <Button isOn>Go</Button>, COLOURS.background[0]],
  ['an icon', <IconButton name="search" label="Go" />, COLOURS.foreground[0]],
  ['an icon on a video', <IconButton name="up" label="Go" colour={ON_PICTURE} />, PRESSED_PICTURE],
  ['Close on a picture', <CloseOnPicture onPress={nothing} />, PRESSED_PICTURE],
  ['a button on a dark line', <DarkButton>Go</DarkButton>, COLOURS.background[0]],
]
const controls: typeof parts = [
  ['a switch', <Switch label="Go" isOn onChange={nothing} />, COLOURS.foreground[0]],
  [
    'a list to choose from',
    <Select label="Go" options={choices} value={1} onChange={nothing} />,
    COLOURS.foreground[0],
  ],
  [
    'a tick with its row',
    <Choice isMany isChosen onChoose={nothing}>
      <Text>Go</Text>
    </Choice>,
    COLOURS.foreground[0],
  ],
  [
    'the chosen one of a few',
    <Connected label="Go" choices={choices.slice(0, 1)} chosen={1} onChange={nothing} />,
    COLOURS.background[0],
  ],
  [
    'a word of a few',
    <Chips label="Go" choices={choices.slice(0, 1)} chosen={1} onChange={nothing} />,
    COLOURS.foreground[0],
  ],
]
/** The first thing in it that can be pressed. */
const pressable = () =>
  screen.root!.queryAll(({ props }) => props['onResponderGrant'] !== undefined)

describe.each([...parts, ...controls])('%s', (_name, part, layer) => {
  it('answers a finger at once, and shows a keyboard where it is', async () => {
    await render(part)
    const root = screen.root!
    const button = root.props['onResponderGrant'] ? root : pressable()[0]!
    expect(screen.queryByTestId('pressed')).toBeNull()
    await putDown(button)
    expect(styleOf('pressed').backgroundColor).toBe(layer)
    // A finger never leaves an outline.
    expect(screen.queryByTestId('focus-ring')).toBeNull()
    await letGo(button)
    expect(screen.queryByTestId('pressed')).toBeNull()

    await reach(button)
    const { borderWidth, borderColor } = styleOf('focus-ring')
    expect(borderWidth).toBe(2)
    expect(borderColor).toBeTruthy()
    await fireEvent(button, 'blur', { nativeEvent: {} })
    expect(screen.queryByTestId('focus-ring')).toBeNull()
  })
})

it('has an outline that is seen on every ground', async () => {
  const ring = async (part: ReactElement) => {
    await render(part)
    await reach(screen.root!)
    return styleOf('focus-ring')
  }
  // Around what has a ground of its own, with a gap of 2 between.
  const around = await ring(<Pressable hasGround ground="signal" radius={12} />)
  expect(around).toMatchObject({
    top: -4,
    left: -4,
    borderRadius: 16,
    borderColor: COLOURS.ring[0],
  })
  // And inside a row, where a list would cut it off.
  expect(await ring(<Pressable radius={12} />)).toMatchObject({ top: 0, borderRadius: 12 })
  expect(await ring(<Pressable ground="dark" />)).toMatchObject({
    borderColor: COLOURS.background[0],
  })
  // White on a dark picture, and dark on a bright one.
  expect(await ring(<Pressable ground="picture" />)).toMatchObject({ borderColor: ON_PICTURE })
  expect(screen.getByTestId('focus-ring').children).toHaveLength(1)
})

describe.each([true, false])('with animations: %s', (hasMotion) => {
  let stop: () => void
  beforeEach(async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(!hasMotion)
    await act(async () => void (stop = watchMotion()))
  })
  afterEach(() => {
    stop()
    jest.restoreAllMocks()
  })

  it('lets the colour go softly', async () => {
    await render(<Button>Go</Button>)
    const button = screen.getByRole('button')
    await putDown(button)
    expect(screen.queryByTestId('released')).toBeNull()
    await letGo(button)
    expect(screen.queryAllByTestId('released')).toHaveLength(hasMotion ? 1 : 0)
    await putDown(button)
    expect(screen.queryByTestId('released')).toBeNull()
  })
})

it('stays calm where something else answers, and where a finger may only want to scroll', async () => {
  await render(<Pressable isQuiet testID="film" />)
  await putDown(screen.getByTestId('film'))
  expect(screen.queryByTestId('pressed')).toBeNull()
  await screen.rerender(<Pressable key="row" isInList testID="row" />)
  await putDown(screen.getByTestId('row'))
  expect(screen.queryByTestId('pressed')).toBeNull()
  await act(async () => void jest.advanceTimersByTime(100))
  expect(screen.getByTestId('pressed')).toBeTruthy()
  // A keyboard uses Back in place of the page behind a question.
  await screen.rerender(<Backdrop onPress={nothing} />)
  expect(screen.root!.props['focusable']).toBe(false)
})

it('does not count a press in a list when the finger has gone far, also where nothing scrolls', async () => {
  const pressed = jest.fn()
  await render(<Pressable isInList testID="row" onPress={pressed} />)
  const row = screen.getByTestId('row')
  const from = { nativeEvent: { pageX: 100, pageY: 300 } }
  const press = async (pageX: number, pageY: number) => {
    await fireEvent(row, 'touchStart', from)
    await fireEvent.press(row, { nativeEvent: { pageX, pageY } })
  }
  await press(100, 420)
  expect(pressed).not.toHaveBeenCalled()
  // No finger is quite still.
  await press(110, 310)
  expect(pressed).toHaveBeenCalledTimes(1)
  // A screen reader presses without one.
  await fireEvent.press(row)
  expect(pressed).toHaveBeenCalledTimes(2)
})

/** The corners of what a button lies on, while nothing moves. */
const corners = () => {
  const all = screen.root!.queryAll(({ props }) => {
    const style = StyleSheet.flatten(props['style'] as ViewStyle) ?? {}
    return typeof style.borderRadius === 'number' && style.backgroundColor !== undefined
  })
  return (StyleSheet.flatten(all[0]!.props['style'] as ViewStyle) ?? {}).borderRadius
}

describe.each([true, false])('the shape, with animations: %s', (hasMotion) => {
  beforeEach(() => useMotionStore.setState({ hasMotion }))
  afterEach(() => useMotionStore.setState({ hasMotion: null }))

  it.each([
    ['a main button of a panel', <Button variant="default" isLarge children="Go" />, 28, 16],
    ['a button', <Button children="Go" />, 24, 12],
    ['a small one', <Button isSmall children="Go" />, 20, 12],
    ['an icon that is on', <IconButton isOn name="order" label="Go" />, 20, 12],
  ])('has round ends and answers with smaller corners: %s', async (_name, part, round, pressed) => {
    const spring = jest.spyOn(Animated, 'spring')
    await render(part)
    expect(corners()).toBe(round)
    const button = screen.getByRole('button')
    await putDown(button)
    await letGo(button)
    const ways = spring.mock.calls.map(([, { toValue }]) => toValue)
    // With less motion the colour alone answers.
    expect(ways).toEqual(hasMotion ? [pressed, round] : [])
    expect(spring.mock.calls.every(([, { useNativeDriver }]) => useNativeDriver)).toBe(true)
    spring.mockRestore()
  })
})

it.each([
  ['light', 0],
  ['dark', 1],
] as const)('never looks usable when it is not, in the %s theme', async (theme, index) => {
  jest.mocked(useColorScheme).mockReturnValue(theme)
  const looks = async (part: ReactElement) => {
    await render(part)
    const words = StyleSheet.flatten(screen.getByText('Go').props['style'] as TextStyle)
    const ground = StyleSheet.flatten(screen.getByText('Go').parent!.props['style'] as ViewStyle)
    return [ground?.backgroundColor, words?.color]
  }
  const text = COLOURS.foreground[index]
  expect(await looks(<Button disabled variant="default" children="Go" />)).toEqual([
    `${text}1a`,
    `${text}61`,
  ])
  expect(await looks(<Button disabled children="Go" />)).toEqual([`${text}1a`, `${text}61`])
  expect(await looks(<Button disabled variant="plain" children="Go" />)).toEqual([
    undefined,
    `${text}61`,
  ])
  expect(await looks(<Button children="Go" />)).toEqual([COLOURS.muted[index], text])
  jest.mocked(useColorScheme).mockReturnValue('light')
})
