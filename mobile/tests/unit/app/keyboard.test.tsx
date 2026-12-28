import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { DeviceEventEmitter, StyleSheet, Text, type ViewStyle } from 'react-native'
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context'
import { Dialog } from '@/ui/above/dialog'
import { Sheet } from '@/ui/above/sheet'

const SCREEN = 800
const KEYBOARD = 300
const EDGES = { top: 0, right: 0, bottom: 48, left: 0 }

const Bottom = () => <Text>{`Buttons of Android: ${useSafeAreaInsets().bottom}`}</Text>
const type = (name: 'keyboardDidShow' | 'keyboardDidHide') =>
  act(async () => {
    const screenY = name === 'keyboardDidShow' ? SCREEN - KEYBOARD : SCREEN
    DeviceEventEmitter.emit(name, { endCoordinates: { screenY, height: SCREEN - screenY } })
    await Promise.resolve()
  })

it.each([
  ['a question', () => <Dialog title="Name" onClose={jest.fn()} children={<Bottom />} />],
  ['a panel', () => <Sheet label="Name" onClose={jest.fn()} children={<Bottom />} />],
])('keeps %s above the keyboard, and lets it down again', async (_what, Shown) => {
  await render(<SafeAreaInsetsContext value={EDGES} children={<Shown />} />)
  expect(screen.getByText('Buttons of Android: 48')).toBeOnTheScreen()
  const isWindow = (style?: ViewStyle) => StyleSheet.flatten(style)?.paddingBottom === 0
  const [window] = screen.container.queryAll(({ props }) => isWindow(props['style']))
  await fireEvent(window!, 'layout', {
    persist: () => undefined,
    nativeEvent: { layout: { x: 0, y: 0, width: 400, height: SCREEN } },
  })
  await type('keyboardDidShow')
  expect(window).toHaveStyle({ paddingBottom: KEYBOARD })
  expect(screen.getByText('Buttons of Android: 0')).toBeOnTheScreen()
  await type('keyboardDidHide')
  expect(window).toHaveStyle({ paddingBottom: 0 })
})
