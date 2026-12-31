import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { AppState } from 'react-native'
import { access } from '../../native/button'

const { ButtonLine } = jest.requireActual<typeof import('@/features/button/button-line')>(
  '@/features/button/button-line',
)
const NAME = /^Button over other apps/
let comeToFront: () => void
beforeEach(() => {
  Object.assign(access, { isOn: false, opened: 0 })
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    comeToFront = () => listener('active')
    return { remove: jest.fn() }
  })
})
const open = async () => {
  await render(<ButtonLine />)
  await fireEvent.press(screen.getByRole('button', { name: NAME }))
}

it('is off at first, and says what the access can do before it leads to Android', async () => {
  await open()
  expect(screen.getByText('Off')).toBeTruthy()
  expect(screen.getByText(/can read what is on the screen, also\s+messages/)).toBeTruthy()
  expect(access.opened).toBe(0)
  await fireEvent.press(screen.getByRole('button', { name: "Open Android's settings" }))
  expect(access.opened).toBe(1)
})

it('notices what was changed in Android', async () => {
  await open()
  access.isOn = true
  await act(() => comeToFront())
  await waitFor(() => expect(screen.getByText('On')).toBeTruthy())
})
