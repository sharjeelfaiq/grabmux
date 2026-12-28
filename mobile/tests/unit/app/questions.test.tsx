import type { GrabmuxApi } from '@shared/api'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { COLOURS } from '@/ui/colours'

const forgetRemoved = jest.fn(() => Promise.resolve())
globalThis.grabmux = new Proxy({} as GrabmuxApi, {
  get: (_target, name) => (name === 'forgetRemoved' ? forgetRemoved : () => Promise.resolve(null)),
})
// The stores listen to the backend as soon as they are loaded.
const load = <T extends object>(path: string) => jest.requireActual<T>(path)
const { useUndoStore } = load<typeof import('@shared/ui/common/undo-store')>(
  '@shared/ui/common/undo-store',
)
const { useHistoryStore } = load<typeof import('@shared/ui/saved/history-store')>(
  '@shared/ui/saved/history-store',
)
const { UndoBar } = load<typeof import('@/features/app/undo-bar')>('@/features/app/undo-bar')
const { openExtra } = load<typeof import('@/features/app/place-store')>(
  '@/features/app/place-store',
)
const { DeleteDialog } = load<typeof import('@/features/saved/delete-dialog')>(
  '@/features/saved/delete-dialog',
)
const button = (name: string) => screen.getByRole('button', { name })
const words = (name: string) => screen.getByText(name)

it('keeps the line with Undo until it is used, closed or left behind', async () => {
  const undo = jest.fn(() => Promise.resolve())
  const remove = () => useUndoStore.getState().offer({ from: 'history', titles: ['Kites'], undo })
  const isShown = () => screen.queryByText('Removed from the history: Kites') !== null
  jest.useFakeTimers()
  await render(<UndoBar />)
  await act(remove)
  await act(() => jest.advanceTimersByTime(3_600_000))
  jest.useRealTimers()
  expect(isShown()).toBe(true)
  await fireEvent.press(button('Close'))
  expect(isShown()).toBe(false)
  expect(undo).not.toHaveBeenCalled()
  expect(forgetRemoved).toHaveBeenCalledTimes(1)

  await act(remove)
  await fireEvent.press(button('Undo'))
  expect(isShown()).toBe(false)
  expect(undo).toHaveBeenCalledTimes(1)

  await act(remove)
  await act(() => openExtra('search'))
  expect(isShown()).toBe(false)
  await act(() => openExtra(null))
})

it('names what deletes in the colour of a problem, below what keeps', async () => {
  const error = { color: COLOURS.destructive[0] }
  const file = { id: 1, title: 'Kites', bytes: 5, files: undefined }
  await render(<DeleteDialog />)
  await act(() => useHistoryStore.setState({ deleting: [file as never] }))
  const names = () => screen.getAllByRole('button').map((one) => one.props['accessibilityLabel'])
  expect(words('Delete the file')).toHaveStyle(error)
  expect(words('Keep the file')).not.toHaveStyle(error)
  expect(names()).toHaveLength(2)
  await act(() => useHistoryStore.setState({ deleting: null }))
})
