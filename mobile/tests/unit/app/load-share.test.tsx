import { act, render, screen } from '@testing-library/react-native'
import { loadApp, loadShare } from '@/load-app'
import engine, { phone } from '../../native/engine'

it('opens the whole app when Grabmux could not start, because only there is room for the reason', async () => {
  const Share = loadShare()
  await render(<Share text="https://youtu.be/kites_00001" order={1} />)
  expect(phone.openedFromShare).toBe('as it is')
})

it('reads the link of the whole app also when the panel has started everything before', async () => {
  const App = loadApp({ databaseName: 'load-share.db' })
  const Share = loadShare()
  await render(<Share text="What a nice day" order={1} />)
  expect(screen.getByRole('header', { name: 'No video in this link' })).toBeOnTheScreen()
  const take = jest.spyOn(engine, 'takeOpened')
  await render(<App />)
  await act(() => Promise.resolve())
  expect(take).toHaveBeenCalled()
})

it('keeps a link for the whole app when a panel closes after it has come', async () => {
  const App = loadApp({ databaseName: 'load-share-2.db' })
  const Share = loadShare()
  await render(<App />)
  const panel = await render(<Share text="https://youtu.be/kites_00001" order={1} />)
  await act(async () => phone.send('onOpened', { text: 'https://youtu.be/kites_00002' }))
  await act(async () => void panel.unmount())
  // The stores need the backend as soon as they are loaded.
  const { useVideoStore } = jest.requireActual<typeof import('@shared/ui/video/video-store')>(
    '@shared/ui/video/video-store',
  )
  expect(useVideoStore.getState().link).toContain('kites_00002')
})
