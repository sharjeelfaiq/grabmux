import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo, Animated } from 'react-native'
import { Dialog } from '@/ui/above/dialog'
import { PULL, watchMotion } from '@/ui/motion'
import { Sheet, SheetTitle } from '@/ui/above/sheet'
import { SheetRoom } from '@/ui/above/sheet-room'
import { Text } from '@/ui/text'

// Fingers are tried in scripts/emulator/pull-tests.mjs.
const room = () => screen.getByTestId('room')
const pullAway = () => fireEvent(room(), 'away')
const all = { includeHiddenElements: true }

it('closes a sheet that was pulled down, like a press beside it', async () => {
  const close = jest.fn()
  await render(
    <Sheet label="Quality" onClose={close}>
      <SheetTitle title="Quality" onClose={close} />
    </Sheet>,
  )
  expect(room().props).toMatchObject({ isOn: true, isDown: true, ...PULL })
  await pullAway()
  expect(close).toHaveBeenCalledTimes(1)
})

it('closes the whole panel from its second step, and Back still goes one step back', async () => {
  const [close, back] = [jest.fn(), jest.fn()]
  await render(
    <SheetRoom>
      <Sheet label="Options" onClose={close} onBack={back}>
        <SheetTitle title="Options" onBack={back} onClose={close} />
      </Sheet>
    </SheetRoom>,
  )
  await pullAway()
  expect(close).toHaveBeenCalledTimes(1)
  expect(back).not.toHaveBeenCalled()
  await fireEvent.press(screen.getByRole('button', { name: 'Back' }))
  expect(back).toHaveBeenCalledTimes(1)
})

it('brings back a panel that is still open after a pull', async () => {
  await render(<Sheet label="Quality" onClose={() => undefined} />)
  const before = room().props['round'] as number
  await pullAway()
  expect(room().props['round']).not.toBe(before)
})

it('comes up by itself, so that a finger can stop it, but not when it follows a finger already', async () => {
  const { unmount } = await render(<Sheet label="Quality" onClose={() => undefined} />)
  expect(room().props['rises']).toBe(true)
  await unmount()
  const rise = {
    ...{ way: new Animated.Value(0), isMoving: true, touches: {} },
    ...{ onRest: () => undefined, onPull: () => undefined },
  }
  await render(<Sheet label="Player" onClose={() => undefined} rise={rise} />)
  expect(room().props).toMatchObject({ rises: false, isOn: false })
})

it('shows a line for it, and keeps the button for a screen reader', async () => {
  await render(
    <Sheet label="Quality" onClose={() => undefined}>
      <SheetTitle title="Quality" onClose={() => undefined} />
    </Sheet>,
  )
  expect(screen.getByTestId('pull', all).props['importantForAccessibility']).toBe('no')
  expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy()
})

it('leaves a question where it is', async () => {
  await render(
    <Dialog title="Delete the files?" onClose={() => undefined}>
      <Text>They are gone then.</Text>
    </Dialog>,
  )
  expect(screen.queryByTestId('room', all)).toBeNull()
  expect(screen.queryByTestId('pull', all)).toBeNull()
})

it.each([true, false])('glides only when Android shows animations: %s', async (hasMotion) => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(!hasMotion)
  let stop = () => undefined as void
  await act(async () => void (stop = watchMotion()))
  await render(<Sheet label="Quality" onClose={() => undefined} />)
  expect(room().props).toMatchObject({ damping: 0.9, stiffness: hasMotion ? 700 : 0 })
  stop()
})
