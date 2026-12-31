import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { AI_GUIDE, DOWNLOAD_PAGE, TERMINAL_GUIDE } from '@shared/app-info'
import * as Clipboard from 'expo-clipboard'
import { Linking, Share } from 'react-native'
import { startBackend } from '@/backend/start-backend'

const { client } = startBackend({ version: '1.3.0', isRelease: false, databaseName: 'apps.db' })
globalThis.grabmux = client
const { AppsPage } = jest.requireActual<typeof import('@/pages/apps-page')>('@/pages/apps-page')
const { AppSettings } = jest.requireActual<typeof import('@/features/settings/app-settings')>(
  '@/features/settings/app-settings',
)
const { useAppStore } = jest.requireActual<typeof import('@shared/ui/app/app-store')>(
  '@shared/ui/app/app-store',
)

const press = (name: string | RegExp) =>
  act(async () => void (await fireEvent.press(screen.getByRole('button', { name }))))
const show = async () => {
  await render(<AppsPage />)
  // Its version comes from the backend.
  await screen.findByText('You are using this one, version 1.3.0')
}

it('opens from its line in Settings', async () => {
  await act(() => useAppStore.getState().loadSettings())
  await render(<AppSettings />)
  await press('Apps')
  expect(useAppStore.getState().page).toBe('apps')
})

it('shows both apps, and marks only the one that is open', async () => {
  await show()
  expect(screen.getAllByText(/^You are using this one/)).toHaveLength(1)
  const phone = within(screen.getByLabelText('Grabmux for Android'))
  expect(phone.getByText('You are using this one, version 1.3.0')).toBeOnTheScreen()
  expect(phone.getByText('Needs Android 10 or newer.')).toBeOnTheScreen()
  const windows = within(screen.getByLabelText('Grabmux for Windows'))
  expect(windows.getByText('Needs Windows 11, 64-bit.')).toBeOnTheScreen()
})

it('hands the address to the Share menu, and nothing else', async () => {
  const share = jest
    .spyOn(Share, 'share')
    .mockResolvedValue({ action: 'dismissedAction', activityType: undefined })
  await show()
  expect(share).not.toHaveBeenCalled()
  await press('Send link to my PC')
  expect(share.mock.calls).toEqual([[{ message: 'https://grabmux.app/download' }]])
  expect(screen.queryByRole('alert')).toBeNull()

  share.mockRejectedValue(new Error('no menu'))
  await press('Send link to my PC')
  expect(screen.getByText('Android could not open its Share menu.')).toBeOnTheScreen()
})

it('opens the guides, and says when there is no browser. The address can be copied all the same', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue()
  const copied = jest.spyOn(Clipboard, 'setStringAsync')
  await show()
  await press(/^Terminal\. .* Opens in your browser$/)
  expect(open).toHaveBeenLastCalledWith(TERMINAL_GUIDE)
  await press(/^AI apps\. .* Opens in your browser$/)
  expect(open).toHaveBeenLastCalledWith(AI_GUIDE)
  expect(screen.queryByRole('alert')).toBeNull()

  open.mockRejectedValue(new Error('no browser'))
  await press(/^AI apps\. /)
  expect(screen.getByText('Android could not open your browser.')).toBeOnTheScreen()
  await press('Copy the address')
  expect(copied).toHaveBeenLastCalledWith(DOWNLOAD_PAGE)
  expect(screen.getByText('Copied')).toBeOnTheScreen()
})
