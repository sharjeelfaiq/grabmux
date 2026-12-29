import { act, render, screen } from '@testing-library/react-native'
import { loadApp, loadShare } from '@/load-app'
import engine, { phone } from '../../native/engine'

it('opens the whole app when Grabmux could not start, because only there is room for the reason', async () => {
  const Share = loadShare()
  await render(<Share text="https://youtu.be/kites_00001" />)
  expect(phone.openedFromShare).toBe('as it is')
})

it('reads the link of the whole app also when the panel has started everything before', async () => {
  const App = loadApp({ databaseName: 'load-share.db' })
  const Share = loadShare()
  await render(<Share text="What a nice day" />)
  expect(screen.getByRole('header', { name: 'No video in this link' })).toBeOnTheScreen()
  const take = jest.spyOn(engine, 'takeOpened')
  await render(<App />)
  await act(() => Promise.resolve())
  expect(take).toHaveBeenCalled()
})
