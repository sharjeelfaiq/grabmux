import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet, type ViewStyle } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import { COLOURS } from '@/ui/colours'
import { useMotionStore } from '@/ui/motion'
import { TextField } from '@/ui/text-field'

const options = { version: '1.0.0', isRelease: true, databaseName: 'fields.db' }
globalThis.grabmux = startBackend(options).client
// The stores ask the backend as soon as they are loaded.
const { LinkField } = jest.requireActual<typeof import('@/features/sites/link-field')>(
  '@/features/sites/link-field',
)
const { useVideoStore } = jest.requireActual<typeof import('@shared/ui/video/video-store')>(
  '@shared/ui/video/video-store',
)

const LIGHT = 0
const styleOf = (part: { props: Record<string, unknown> }): ViewStyle =>
  StyleSheet.flatten(part.props['style'] as ViewStyle) ?? {}

beforeEach(() => useMotionStore.setState({ hasMotion: false }))
afterEach(() => useMotionStore.setState({ hasMotion: null }))

it('shows which field is written in, and leaves the words where they are', async () => {
  await render(<TextField label="Name" value="Kites" />)
  const field = screen.getByLabelText('Name')
  /** From the edge of the field to its words. */
  const place = () => {
    const { borderWidth, paddingHorizontal, paddingVertical } = styleOf(field)
    return [paddingHorizontal, paddingVertical].map((room) => Number(room) + Number(borderWidth))
  }
  const before = place()
  const round = { minHeight: 56, borderRadius: 28 }
  expect(field).toHaveStyle({ ...round, borderWidth: 1, borderColor: COLOURS.input[LIGHT] })
  await fireEvent(field, 'focus')
  expect(field).toHaveStyle({ ...round, borderWidth: 2, borderColor: COLOURS.ring[LIGHT] })
  expect(place()).toEqual(before)
  await fireEvent(field, 'blur')
  expect(field).toHaveStyle({ borderWidth: 1, borderColor: COLOURS.input[LIGHT] })
})

it('keeps its name in view, and says a mistake directly below', async () => {
  const problem = 'Write a whole number of megabytes, like 200.'
  const field = (about: object) => (
    <TextField label="Megabytes" spoken="Largest file size in MB" value="x" {...about} />
  )
  const { rerender } = await render(field({}))
  // A screen reader says it with the field, and not twice.
  expect(screen.queryByText('Megabytes')).toBeNull()
  expect(screen.getByText('Megabytes', { includeHiddenElements: true })).toBeOnTheScreen()
  expect(screen.queryByRole('alert')).toBeNull()
  await rerender(field({ problem }))
  const box = screen.getByLabelText('Largest file size in MB')
  expect(box.props['accessibilityHint']).toBe(problem)
  expect(box).toHaveStyle({ borderColor: COLOURS.destructive[LIGHT] })
  expect(screen.getByRole('alert')).toHaveTextContent(problem)
  expect(screen.getByRole('alert')).toHaveStyle({ color: COLOURS.destructive[LIGHT] })
})

it('has one round field for links and words, without a line and with its button inside', async () => {
  await render(<LinkField />)
  const input = screen.getByLabelText('Video link')
  const ground = () => styleOf(input.parent!)
  const quiet = ground()
  expect(quiet).toMatchObject({ minHeight: 56, borderRadius: 28 })
  expect(quiet.borderWidth).toBeUndefined()
  await fireEvent(input, 'focus')
  // It gets a little wider, and stays round.
  expect(Number(ground().marginRight)).toBeLessThan(Number(quiet.marginRight))
  expect(ground().borderRadius).toBe(28)
  expect(screen.queryByRole('button', { name: 'Empty the field' })).toBeNull()
  await fireEvent.changeText(input, 'kites')
  const button = screen.getByRole('button', { name: 'Empty the field' })
  expect(button.parent).toBe(input.parent)
  await fireEvent.press(button)
  expect(useVideoStore.getState().link).toBe('')
})
