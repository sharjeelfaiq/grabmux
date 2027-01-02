import { act, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo, Animated, StyleSheet, type ViewStyle } from 'react-native'
import { DarkLine } from '@/ui/above/dark-line'
import { PictureMark } from '@/ui/choice'
import { watchMotion } from '@/ui/motion'
import { Text } from '@/ui/text'

// The small answers to a press (GM-631 to GM-635).
let stop: () => void
async function start(hasMotion: boolean) {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(!hasMotion)
  await act(async () => void (stop = watchMotion()))
}
afterEach(() => {
  stop()
  jest.restoreAllMocks()
})

const styleOf = (id: string) =>
  StyleSheet.flatten<ViewStyle>(
    screen.getByTestId(id, { includeHiddenElements: true }).props['style'] as ViewStyle,
  )!
const moved = (id: string) => Object.values((styleOf(id).transform as Record<string, number>[])[0]!)

describe.each([true, false])('with animations: %s', (hasMotion) => {
  beforeEach(() => start(hasMotion))

  it('lets the tick on a picture grow in, and only fade when it goes', async () => {
    const spring = jest.spyOn(Animated, 'spring')
    const fade = jest.spyOn(Animated, 'timing')
    await render(<PictureMark isChosen />)
    // One that was chosen before stands still.
    expect([styleOf('picture-mark').opacity, ...moved('picture-mark')]).toEqual([1, 1])
    expect(spring).not.toHaveBeenCalled()
    await screen.rerender(<PictureMark isChosen={false} />)
    expect(spring).not.toHaveBeenCalled()
    expect(fade).toHaveBeenCalledTimes(hasMotion ? 1 : 0)
    if (!hasMotion) expect(styleOf('picture-mark').opacity).toBe(0)
    await screen.rerender(<PictureMark isChosen />)
    expect(spring).toHaveBeenCalledTimes(hasMotion ? 1 : 0)
    if (!hasMotion) expect(moved('picture-mark')).toEqual([1])
  })

  it('lets the tick of the first one that is chosen grow in too', async () => {
    const spring = jest.spyOn(Animated, 'spring')
    await render(<PictureMark isChosen isNew />)
    expect(spring).toHaveBeenCalledTimes(hasMotion ? 1 : 0)
    if (!hasMotion) expect(moved('picture-mark')).toEqual([1])
  })

  it('brings a line with news up from below', async () => {
    const spring = jest.spyOn(Animated, 'spring')
    await render(
      <DarkLine>
        <Text>Removed</Text>
      </DarkLine>,
    )
    expect(spring).toHaveBeenCalledTimes(hasMotion ? 1 : 0)
    if (!hasMotion) expect(moved('dark-line')).toEqual([0])
  })
})
