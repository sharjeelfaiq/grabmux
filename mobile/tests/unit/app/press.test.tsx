import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { ReactElement } from 'react'
import { AccessibilityInfo, StyleSheet, type ViewStyle } from 'react-native'
import { Button } from '@/ui/button'
import { Choice, RadioChoices } from '@/ui/choice'
import { COLOURS, ON_PICTURE, PRESSED_PICTURE } from '@/ui/colours'
import { DarkButton } from '@/ui/dark-line'
import { Backdrop } from '@/ui/dialog'
import { CloseOnPicture, IconButton } from '@/ui/icon'
import { SwitchLine } from '@/ui/line'
import { LineButton } from '@/ui/line-button'
import { watchMotion } from '@/ui/motion'
import { Pressable } from '@/ui/pressable'
import { Select } from '@/ui/select'
import { Switch } from '@/ui/switch'
import { Text } from '@/ui/text'
import { WordTabs } from '@/ui/word-tabs'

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
  ['a line', <LineButton name="Go" onPress={nothing} />, COLOURS.foreground[0]],
  ['an icon', <IconButton name="search" label="Go" />, COLOURS.foreground[0]],
  ['an icon on a video', <IconButton name="up" label="Go" colour={ON_PICTURE} />, PRESSED_PICTURE],
  ['Close on a picture', <CloseOnPicture onPress={nothing} />, PRESSED_PICTURE],
  ['a button on a dark line', <DarkButton>Go</DarkButton>, COLOURS.background[0]],
]
const controls: typeof parts = [
  ['a switch', <Switch label="Go" isOn onChange={nothing} />, COLOURS.foreground[0]],
  [
    'the name of a switch',
    <SwitchLine name="Go" note="It goes." isOn onChange={nothing} />,
    COLOURS.foreground[0],
  ],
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
    <RadioChoices label="Go" choices={choices.slice(0, 1)} chosen={1} onChange={nothing} />,
    COLOURS.background[0],
  ],
  [
    'a word of a few',
    <WordTabs label="Go" choices={choices.slice(0, 1)} chosen={1} onChange={nothing} />,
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
