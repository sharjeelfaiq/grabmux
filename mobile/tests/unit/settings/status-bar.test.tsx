import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { AppState } from 'react-native'
import { phone } from '../../native/engine'

const setSettings = jest.fn(async (change: object) => change)
globalThis.grabmux = { setSettings } as never
const { StatusBarSetting } = jest.requireActual<
  typeof import('@/features/settings/status-bar-setting')
>('@/features/settings/status-bar-setting')

const NAME = 'Progress in the status bar'
const REFUSED = 'Android does not allow Grabmux to show it there.'
let comeToFront: () => void
beforeEach(() => {
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    comeToFront = () => listener('active')
    return { remove: jest.fn() }
  })
})

it('is only there where Android has such a sign', async () => {
  phone.signState = 'missing'
  await render(<StatusBarSetting isOn />)
  await act(() => Promise.resolve())
  expect(screen.queryByText(NAME)).toBeNull()
})

it('can be switched off', async () => {
  phone.signState = 'allowed'
  await render(<StatusBarSetting isOn />)
  await fireEvent.press(await screen.findByRole('switch', { name: NAME, checked: true }))
  expect(setSettings).toHaveBeenCalledWith({ statusBar: false })
})

it('says when Android refuses it, leads to its page, and notices the change there', async () => {
  phone.signState = 'refused'
  await render(<StatusBarSetting isOn />)
  expect(await screen.findByText(REFUSED)).toBeTruthy()
  await fireEvent.press(screen.getByRole('button', { name: "Open Android's settings" }))
  expect(phone.isInSignSettings).toBe(true)
  phone.signState = 'allowed'
  await act(() => comeToFront())
  await waitFor(() => expect(screen.queryByText(REFUSED)).toBeNull())
  // Nothing is missing where nobody wants it.
  phone.signState = 'refused'
  await screen.rerender(<StatusBarSetting isOn={false} />)
  await act(() => comeToFront())
  expect(screen.queryByText(REFUSED)).toBeNull()
})
