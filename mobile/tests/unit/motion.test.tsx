import { act, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import { Dialog } from '@/ui/dialog'
import { watchMotion } from '@/ui/motion'
import { Sheet, SheetRoom } from '@/ui/sheet'
import { Text } from '@/ui/text'

const close = () => undefined
let stop: () => void
/** As with "Remove animations" of Android on or off. */
async function start(hasMotion: boolean) {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(!hasMotion)
  await act(async () => void (stop = watchMotion()))
}
afterEach(() => stop())

/** The window that Android makes for what lies above the page. */
const above = () => screen.root!

describe.each([
  [true, 'fade'],
  [false, 'none'],
])('with animations: %s', (hasMotion, kind) => {
  beforeEach(() => start(hasMotion))

  it('opens a question', async () => {
    await render(
      <Dialog title="Clear the history?" onClose={close}>
        <Text>Yes</Text>
      </Dialog>,
    )
    expect(screen.getByText('Yes')).toBeTruthy()
    expect(above().type).toBe('Modal')
    expect(above().props['animationType']).toBe(kind)
  })

  it('keeps one window while its sheets change', async () => {
    const asked: string[] = []
    const room = (name: string) => (
      <SheetRoom>
        <Sheet key={name} label={name} onClose={() => asked.push(name)}>
          <Text>{name}</Text>
        </Sheet>
      </SheetRoom>
    )
    await render(room('Reading'))
    expect(above().props['animationType']).toBe(kind)
    const before = above()
    await screen.rerender(room('Video'))
    expect(above()).toBe(before)
    expect(screen.queryByText('Reading')).toBeNull()
    expect(screen.getByText('Video')).toBeTruthy()
    // The back button of the phone closes what is there now.
    await act(async () => (above().props['onRequestClose'] as () => void)())
    expect(asked).toEqual(['Video'])
  })
})
