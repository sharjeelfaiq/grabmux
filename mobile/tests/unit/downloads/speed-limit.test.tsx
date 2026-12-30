import type { SettingsReply } from '@shared/api'
import { fireEvent, render, screen } from '@testing-library/react-native'

const setSettings = jest.fn((change: object) => Promise.resolve(change as SettingsReply))
const liftSpeedLimit = jest.fn(() => Promise.resolve(null))
Object.assign(globalThis, {
  grabmux: {
    onDownloadEvent: () => () => undefined,
    onQueueChange: () => () => undefined,
    getPicture: () => Promise.resolve(null),
    getProxy: () => Promise.resolve({ proxy: null, problem: null }),
    ...{ setSettings, liftSpeedLimit },
  },
})
// The stores listen to it as soon as they are loaded.
const { useAppStore } = jest.requireActual<typeof import('@shared/ui/app/app-store')>(
  '@shared/ui/app/app-store',
)
const { useDownloadStore } = jest.requireActual<
  typeof import('@shared/ui/downloads/download-store')
>('@shared/ui/downloads/download-store')
const { InternetSettings } = jest.requireActual<
  typeof import('@/features/settings/internet-settings')
>('@/features/settings/internet-settings')
const { DownloadingNow } = jest.requireActual<typeof import('@/features/downloads/now')>(
  '@/features/downloads/now',
)

it('keeps only a speed that makes sense', async () => {
  useAppStore.setState({ settings: { speedLimit: 3 } as SettingsReply })
  await render(<InternetSettings />)
  await fireEvent.press(screen.getByRole('button', { name: 'Speed limit: 3 MB per second' }))
  const field = screen.getByLabelText('Speed limit, in MB per second')
  expect(field).toHaveDisplayValue('3')
  await fireEvent.changeText(field, '0,5')
  expect(setSettings).toHaveBeenLastCalledWith({ speedLimit: 0.5 })
  await fireEvent.changeText(field, 'fast')
  expect(screen.getByRole('alert')).toHaveTextContent(/^Write a number from 0.1 to 1000/)
  expect(setSettings).toHaveBeenCalledTimes(1)
  await fireEvent.changeText(field, '')
  expect(setSettings).toHaveBeenLastCalledWith({ speedLimit: null })
  expect(screen.queryByRole('alert')).toBeNull()
})

it('lets the user turn off several pieces at once', async () => {
  useAppStore.setState({ settings: { speedLimit: null, severalPieces: true } as SettingsReply })
  await render(<InternetSettings />)
  await fireEvent.press(screen.getByRole('button', { name: /^Proxy and connection: / }))
  await fireEvent.press(screen.getByRole('switch', { name: 'Load several pieces at once' }))
  expect(setSettings).toHaveBeenLastCalledWith({ severalPieces: false })
})

it('says that a download is limited, and takes the limit away', async () => {
  const video = { id: 'kites_00001', title: 'Red kites', durationSeconds: 3, thumbnailUrl: null }
  const progress = { step: 'video', percent: 40, bytesPerSecond: null, secondsLeft: null }
  const running = (change: object) =>
    useDownloadStore.setState({
      download: {
        ...{ status: 'running', jobId: 'job', video, choice: { quality: { kind: 'best' } } },
        ...{ warnings: [], isStopping: false, progress: { ...progress, ...change } },
      } as never,
    })
  running({ speedLimit: 2 })
  await render(<DownloadingNow />)
  expect(screen.getByText('Limited to 2 MB per second.')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'No limit for this one' }))
  expect(liftSpeedLimit).toHaveBeenCalledWith({ jobId: 'job' })
})
