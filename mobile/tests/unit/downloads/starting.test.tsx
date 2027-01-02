import { act, render, screen } from '@testing-library/react-native'
import { StyleSheet, type ViewStyle } from 'react-native'
import { useStarting } from '@shared/ui/downloads/starting'
import { Button } from '@/ui/button'
import { COLOURS } from '@/ui/colours'

beforeEach(() => void jest.useFakeTimers())
afterEach(() => void jest.useRealTimers())

const state = () => {
  const { pressed, isSlow } = useStarting.getState()
  return { pressed, isSlow }
}

it('starts once, however often somebody presses, and says so only when it is slow', async () => {
  let end = () => {}
  const work = jest.fn(() => new Promise<void>((done) => (end = done)))
  const { press } = useStarting.getState()
  const presses = [1, 2, 3, 4, 5].map(() => press('start', work))
  void press('add', work)
  expect(work).toHaveBeenCalledTimes(1)
  jest.advanceTimersByTime(199)
  expect(state()).toEqual({ pressed: 'start', isSlow: false })
  jest.advanceTimersByTime(1)
  expect(state()).toEqual({ pressed: 'start', isSlow: true })
  end()
  await Promise.all(presses)
  expect(state()).toEqual({ pressed: null, isSlow: false })
})

it('can be pressed again after a fault', async () => {
  const { press } = useStarting.getState()
  await expect(press('add', () => Promise.reject(new Error('made up')))).rejects.toThrow('made up')
  jest.advanceTimersByTime(500)
  expect(state()).toEqual({ pressed: null, isSlow: false })
})

it('keeps the colour and the corners of a pressed button while it is busy', async () => {
  const ground = () =>
    StyleSheet.flatten(
      screen.getByText('Go').parent?.props['style'] as ViewStyle | undefined,
    ) as ViewStyle
  const show = (isBusy: boolean) => (
    <Button variant="default" isLarge isBusy={isBusy}>
      Go
    </Button>
  )
  await render(show(false))
  expect(Number(ground().borderRadius)).toBe(28)
  await screen.rerender(show(true))
  await act(async () => jest.advanceTimersByTime(1000))
  expect(Number(ground().borderRadius)).toBe(16)
  expect(ground().backgroundColor).toBe(COLOURS.primary[0])
  expect(screen.getByRole('button', { name: 'Go', busy: true })).toBeEnabled()
})
