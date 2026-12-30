import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { startBackend } from '@/backend/start-backend'
import { phone } from '../../native/engine'

// The whole app with the real backend. The files are read on the phone in tests/device/link-file.ts.
const options = { version: '1.0.0', isRelease: false, databaseName: 'link-file.db' }
globalThis.grabmux = startBackend(options).client
const { App } = jest.requireActual<typeof import('@/app')>('@/app')
const { useAppStore } = jest.requireActual<typeof import('@shared/ui/app/app-store')>(
  '@shared/ui/app/app-store',
)

const link = (id: string) => `https://www.youtube.com/watch?v=${id}`
const press = async (name: string) =>
  act(async () => void (await fireEvent.press(screen.getByRole('button', { name }))))

it('takes a file that another app shares or that the user chooses, and saves one', async () => {
  await render(<App />)
  await screen.findByRole('button', { name: 'Settings' })
  // The stand-in for Android reads the address itself as the text.
  await act(async () => phone.send('onOpened', { file: `${link('kites_00001')}\nno link` }))
  expect(await screen.findByText('In this file: 1 new, 1 that cannot be used.')).toBeOnTheScreen()
  expect(screen.getByText(/^They stay together in the queue as "shared"/)).toBeOnTheScreen()
  await press('Add 1 video to queue')
  await waitFor(async () => expect((await grabmux.getQueue()).groups).toHaveLength(1))

  await act(async () => void useAppStore.setState({ page: 'settings' }))
  phone.picks = [`${link('kites_00001')}\n${link('kites_00002')}\n`]
  await press('Links from a text file')
  await press('Open a file')
  expect(await screen.findByText('In this file: 1 new, 1 in the queue already.')).toBeOnTheScreen()
  await press('Add 1 video to queue')
  await waitFor(async () => expect((await grabmux.getQueue()).items).toHaveLength(2))

  await act(async () => void useAppStore.setState({ page: 'settings' }))
  await press('Links from a text file')
  await press('Save the queue')
  expect(await screen.findByText('Saved 2 links.')).toBeOnTheScreen()
  expect(phone.texts.at(-1)).toMatchObject({
    name: expect.stringMatching(/^Grabmux queue \d{4}-\d\d-\d\d\.txt$/),
    text: `${link('kites_00001')}\n${link('kites_00002')}\n`,
  })
})
