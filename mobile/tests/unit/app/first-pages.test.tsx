import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import * as Clipboard from 'expo-clipboard'
import { StyleSheet, type ViewStyle } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import { COLOURS } from '@/ui/colours'
import { phone } from '../../native/engine'
import { openTab } from '../screens'

// The whole app with the real backend, before anything was saved.
const options = { version: '1.0.0', isRelease: false, databaseName: 'first-pages.db' }
globalThis.grabmux = startBackend(options).client
const { App } = jest.requireActual<typeof import('@/app')>('@/app')
const places = jest.requireActual<typeof import('@/features/app/place-store')>(
  '@/features/app/place-store',
)
const { showText } = jest.requireActual<typeof import('@/features/app/text-store')>(
  '@/features/app/text-store',
)

const primary = COLOURS.primary[0]
const ground = COLOURS.ground[0]
const button = (name: string) => screen.getByRole('button', { name })
const press = (name: string) =>
  act(async () => void (await fireEvent.press(await screen.findByRole('button', { name }))))
/** The colours that lie one above the other in a button. */
const groundsOf = (name: string) =>
  button(name)
    .queryAll(() => true)
    .map(({ props }) => StyleSheet.flatten(props['style'] as ViewStyle)?.backgroundColor)
const isYellow = (name: string) => groundsOf(name).includes(primary)

async function start() {
  await act(() => places.showPart('saved'))
  await render(<App />)
  await waitFor(() => expect(screen.getAllByRole('tab').length).toBeGreaterThan(1))
}

it('has one yellow button at a time, and first the one for what the user agrees to', async () => {
  await start()
  await screen.findByText(/^Download only videos you own/)
  expect([isYellow('I understand'), isYellow('Paste')]).toEqual([true, false])
  expect(groundsOf('Paste')).toContain(ground)
  await press('I understand')
  await waitFor(() => expect(isYellow('Paste')).toBe(true))
  expect(screen.queryByRole('button', { name: 'I understand' })).toBeNull()
})

it('says on each empty page what will be there, and leads on from it', async () => {
  phone.copied = null
  await start()
  await openTab('Downloading')
  expect(screen.getByText(/^What is being saved, and what waits, will be here/)).toBeOnTheScreen()
  await press('Paste a link')
  // Nothing was copied, so there is a field for it.
  expect(await screen.findByLabelText('Video link')).toBeOnTheScreen()
  for (const [page, words] of [
    ['planned', /^Streams that have not started yet will be here\./],
    ['lists', /^Follow a channel, playlist or profile/],
  ] as const) {
    await act(() => places.openExtra(page))
    expect(screen.getByText(words)).toBeOnTheScreen()
    expect(isYellow('Paste a link')).toBe(false)
  }
})

it('shows a long text on a page like all others', async () => {
  const copy = jest.spyOn(Clipboard, 'setStringAsync').mockResolvedValue(true)
  await start()
  await act(() => showText({ title: 'Log', text: 'one\ntwo' }))
  expect(screen.getByRole('header', { name: 'Log' })).toBeOnTheScreen()
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull()
  await press('Copy all')
  expect(copy).toHaveBeenCalledWith('one\ntwo')
  expect(button('Copied')).toBeOnTheScreen()
  await press('Back')
  expect(screen.queryByRole('header', { name: 'Log' })).toBeNull()
})
