import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Dimensions, StyleSheet, View, type TextStyle, type ViewStyle } from 'react-native'
import { Pressable } from '@/ui/pressable'
import { Sheet } from '@/ui/above/sheet'
import { HeldName, useHolding } from '@/pages/bar/held-name'
import { isRightToLeft, lineRoom } from '@/ui/letters'
import { PictureRow, TICK } from '@/ui/rows/picture-row'
import { Heading, Text } from '@/ui/text'

Object.assign(globalThis, {
  grabmux: { onDownloadEvent: () => () => undefined, onQueueChange: () => () => undefined },
})
const { PartTitle } =
  jest.requireActual<typeof import('@/features/app/top-bar')>('@/features/app/top-bar')
const usual = Dimensions.get('window')
const phone = (width: number, height: number, fontScale: number) =>
  act(() => {
    const window = { width, height, fontScale, scale: 2 }
    Dimensions.set({ window, screen: window })
  })
afterEach(() => phone(usual.width, usual.height, usual.fontScale))
const styleOf = (words: string) =>
  StyleSheet.flatten<TextStyle>(screen.getByText(words).props['style'] as TextStyle)!

it('breaks a heading into equal lines, but not the title of a video', async () => {
  await render(
    <>
      <Heading>Delete all of these videos?</Heading>
      <Heading numberOfLines={3}>Kites over Lahore</Heading>
    </>,
  )
  const lines = (words: string) => screen.getByText(words).props['textBreakStrategy'] as unknown
  expect(lines('Delete all of these videos?')).toBe('balanced')
  expect(lines('Kites over Lahore')).toBe('highQuality')
})

describe('titles in other languages', () => {
  it.each([
    ['پرانے باغ میں ایک صبح', true, 1.2],
    ['12. القمر من خلال تلسكوب', true, 1.2],
    // The first letter decides, and one word is enough for higher lines.
    ['Lahore | پرانے باغ', false, 1.2],
    ['बूढ़ी बिल्ली को नई तरकीबें', false, 1.2],
    ['Kites | पतंग', false, 1.2],
    ['Đường phố Việt Nam', false, 1.2],
    ['Как сохранить видео', false, 1],
    ['哈勃望远镜看到了什么', false, 1],
    ['3:32 Kites over Lahore', false, 1],
    ['', false, 1],
  ])('"%s"', (words, isRight, room) => {
    expect(isRightToLeft(words)).toBe(isRight)
    expect(lineRoom(words)).toBe(room)
  })

  it('stand at the right with higher lines, also with a number and in a heading', async () => {
    await render(
      <>
        <Text>{'خلا کی ویڈیوز'}</Text>
        <Text>
          {1}. {'سحر کے وقت'}
        </Text>
        <Heading>{'پرانا باغ'}</Heading>
        <Text>Kites</Text>
        <Text style={{ textAlign: 'center' }}>{'مکمل'}</Text>
      </>,
    )
    expect(styleOf('خلا کی ویڈیوز')).toMatchObject({ textAlign: 'right', lineHeight: 22 * 1.2 })
    expect(styleOf('1. سحر کے وقت').textAlign).toBe('right')
    expect(styleOf('پرانا باغ')).toMatchObject({ textAlign: 'right', lineHeight: 28 * 1.2 })
    expect(styleOf('Kites').textAlign).toBeUndefined()
    expect(styleOf('Kites').lineHeight).toBe(22)
    expect(styleOf('مکمل').textAlign).toBe('center')
  })
})

describe('large letters', () => {
  function Bar() {
    return (
      <>
        <HeldName />
        <Pressable accessibilityLabel="Bar" {...useHolding('Statuses')} />
      </>
    )
  }
  it('show a name of the bar in full size while a finger holds it', async () => {
    await phone(390, 800, 2)
    await render(<Bar />)
    expect(screen.queryByText('Statuses')).toBeNull()
    await fireEvent(screen.getByLabelText('Bar'), 'longPress')
    expect(screen.getByText('Statuses').props['maxFontSizeMultiplier']).toBeGreaterThan(2)
    await fireEvent(screen.getByLabelText('Bar'), 'pressOut')
    expect(screen.queryByText('Statuses')).toBeNull()
  })
  it('are the only ones that need this', async () => {
    await phone(390, 800, 1.2)
    await render(<Bar />)
    await fireEvent(screen.getByLabelText('Bar'), 'longPress')
    expect(screen.queryByText('Statuses')).toBeNull()
  })

  const row = (
    <PictureRow beside={TICK} picture={<View testID="picture" />} end={<Text>3:32</Text>}>
      <Text>Kites</Text>
    </PictureRow>
  )
  /** Whether the words share a line with the picture. */
  const isBeside = () => {
    const line = StyleSheet.flatten<ViewStyle>(
      screen.getByTestId('picture').parent!.props['style'] as ViewStyle,
    )!
    expect(line.flexDirection).toBe('row')
    return screen.getByText('Kites').parent!.parent === screen.getByTestId('picture').parent
  }
  it.each([
    [390, 1, true],
    [390, 1.3, true],
    [390, 2, false],
    [360, 1.3, true],
    [320, 1, true],
    [320, 1.3, false],
    [800, 2, true],
  ])(
    'on a phone of %d and %d times the size: beside the picture is %s',
    async (width, scale, is) => {
      await phone(width, 800, scale)
      await render(row)
      expect(isBeside()).toBe(is)
    },
  )

  it('never break a word of a heading', async () => {
    await phone(390, 800, 2)
    await render(<PartTitle title="Downloading" />)
    const { maxFontSizeMultiplier: most } = screen.getByText('Downloading').props
    // It has a line of its own, with 20 at each side.
    expect(most).toBeCloseTo(350 / (11 * 0.72 * 32), 2)
    await phone(800, 1000, 2)
    expect(screen.getByText('Downloading').props['maxFontSizeMultiplier']).toBeGreaterThan(2)
  })

  it('give a title a third line', async () => {
    const title = <Text numberOfLines={2}>Kites</Text>
    const lines = () => screen.getByText('Kites').props['numberOfLines'] as number
    await phone(390, 800, 1.3)
    const { rerender } = await render(title)
    expect(lines()).toBe(2)
    await phone(390, 800, 2)
    await rerender(<View>{title}</View>)
    expect(lines()).toBe(3)
  })

  it('let the foot of a panel scroll with the rest when it would cover it', async () => {
    await phone(320, 640, 2)
    await render(
      <Sheet label="Kites" onClose={() => undefined} footer={<Text>Download</Text>}>
        <Text>Choices</Text>
      </Sheet>,
    )
    const foot = () => screen.getByText('Download').parent!
    const isWithTheRest = () => {
      let one = screen.getByText('Download').parent
      while (one && one.type !== 'RCTScrollView') one = one.parent
      return one !== null
    }
    const measured = (height: number) =>
      fireEvent(foot(), 'layout', { nativeEvent: { layout: { height, width: 320, x: 0, y: 0 } } })
    await measured(200)
    expect(isWithTheRest()).toBe(false)
    await measured(420)
    expect(isWithTheRest()).toBe(true)
    // The phone was turned, or its letters are smaller again.
    await measured(200)
    expect(isWithTheRest()).toBe(false)
  })
})
