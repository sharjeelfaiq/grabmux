import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { startBackend } from '@/backend/start-backend'
import { phone } from '../../native/engine'

// The page with the real backend. How Android and the programs go through a proxy is tested on the
// phone, in tests/device/proxy.ts.
const options = { version: '1.0.0', isRelease: false, databaseName: 'proxy.db' }
globalThis.grabmux = startBackend(options).client
const { InternetSettings } = jest.requireActual<
  typeof import('@/features/settings/internet-settings')
>('@/features/settings/internet-settings')
const { useAppStore } = jest.requireActual<typeof import('@shared/ui/app/app-store')>(
  '@shared/ui/app/app-store',
)

const press = async (name: string | RegExp) =>
  act(async () => void (await fireEvent.press(screen.getByRole('button', { name }))))
const type = async (label: string, text: string) =>
  act(async () => void (await fireEvent.changeText(screen.getByLabelText(label), text)))

it('uses a proxy with a password for everything, and forgets it', async () => {
  await useAppStore.getState().loadSettings()
  await render(<InternetSettings />)
  await press(/^Proxy and connection: Same as/)
  await waitFor(() => expect(phone.way).toMatchObject({ mode: 'system' }))
  await fireEvent.press(screen.getByRole('combobox', { name: /^Proxy: Same as/ }))
  await act(
    async () => void (await fireEvent.press(screen.getByRole('radio', { name: 'Another proxy' }))),
  )
  await type('Address and port', 'office')
  await press('Use this proxy')
  expect(await screen.findByRole('alert')).toHaveTextContent(/^Write the address like/)

  await type('Address and port', 'socks5://office:1080')
  await type('Name, if it needs one', 'eva')
  await type('Password, if it needs one', 'secret')
  await press('Use this proxy')
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  expect(phone.way).toEqual({
    ...{ mode: 'socks5', host: 'office', port: 1080 },
    ...{ user: 'eva', password: 'secret', onlyIPv4: false },
  })
  expect(screen.getByLabelText('Password, if it needs one')).toHaveDisplayValue('')

  await act(
    async () => void (await fireEvent.press(screen.getByRole('switch', { name: 'Only IPv4' }))),
  )
  await waitFor(() => expect(phone.way).toMatchObject({ mode: 'socks5', onlyIPv4: true }))
  phone.reached = 'proxy-login'
  await press('Test the connection')
  expect(await screen.findByRole('alert')).toHaveTextContent(/did not accept the name and password/)
  phone.reached = 'yes'
  await press('Test the connection')
  expect(await screen.findByText('It works.')).toBeOnTheScreen()

  await press('Delete this proxy')
  await waitFor(() => expect(phone.way).toMatchObject({ mode: 'system', password: '' }))
  expect(screen.getByRole('combobox', { name: /^Proxy: Same as/ })).toBeOnTheScreen()
})
