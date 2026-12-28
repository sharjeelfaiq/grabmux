import type { Video } from '@shared/api'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { ComponentType } from 'react'

// Which track is taken is tested in shared/tests/text/subtitles.test.ts, and the files in desktop/tests.
let App: ComponentType
let show: (video: Video) => void
let openSettings: () => void
beforeAll(async () => {
  globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { start } = require('@/start') as typeof import('@/start')
  const later = jest.spyOn(globalThis, 'setTimeout').mockReturnValue(undefined as never)
  start({ databaseName: 'subtitles.db' })
  later.mockRestore()
  App = (require('@/app') as typeof import('@/app')).App
  const { useVideoStore } =
    require('@shared/ui/video/video-store') as typeof import('@shared/ui/video/video-store')
  const { useAppStore } =
    require('@shared/ui/app/app-store') as typeof import('@shared/ui/app/app-store')
  /* eslint-enable @typescript-eslint/no-require-imports */
  show = (video) => {
    useAppStore.getState().openPage('home')
    jest.spyOn(grabmux, 'readDetails').mockResolvedValue({ status: 'ok', video })
    useVideoStore.getState().changeLink(`https://youtu.be/${video.id}`, true)
  }
  openSettings = () => {
    useAppStore.getState().openPage('settings')
    useAppStore.getState().openGroup('Saving')
  }
  await grabmux.setSettings({ noticeRead: true })
})

const press = (name: string | RegExp) =>
  act(async () => void (await fireEvent.press(screen.getByRole('button', { name }))))
const low = { resolution: 360, label: '360p', estimatedBytes: null }
const video: Video = {
  id: 'kites_00001',
  title: 'Red kites',
  channel: null,
  durationSeconds: 3,
  thumbnailUrl: null,
  hasPicture: true,
  qualities: [low],
  isPartlyProtected: false,
  heldBack: null,
  chapters: [],
  compatible: low,
  audio: null,
  audioM4a: null,
  subtitles: [{ id: 'en-orig', name: 'English', isAutomatic: true }],
  translations: [
    { id: 'de', name: 'German', isAutomatic: true, isTranslated: true },
    { id: 'hi', name: 'Hindi', isAutomatic: true, isTranslated: true },
  ],
}

it('finds a machine translation and the type of its file', async () => {
  await render(<App />)
  await act(async () => show(video))
  await press('Options: No subtitles, whole video')
  await press('Subtitles: None')
  expect(screen.queryByText(/Hindi/)).toBeNull()
  await press('Show machine translations')
  const field = screen.getByLabelText('Find a language')
  await act(async () => void (await fireEvent.changeText(field, 'hin')))
  expect(screen.queryByText(/German/)).toBeNull()
  await act(async () => {
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Hindi (machine translation)' }))
  })
  await act(async () => void (await fireEvent.press(screen.getByRole('radio', { name: 'LRC' }))))
  expect(screen.getByText(/^LRC is for music players/)).toBeOnTheScreen()
  await press('Done')
  expect(
    screen.getByRole('button', { name: /^Subtitles: Hindi \(machine translation\)/ }),
  ).toBeOnTheScreen()
})

it('chooses the languages from Settings, and names one that is missing', async () => {
  await render(<App />)
  await act(async () => openSettings())
  await press('Subtitles: Choose each time')
  for (const name of ['English', 'Tamil']) {
    const list = screen.getByRole('combobox', { name: /^Add a subtitle language/ })
    await act(async () => void (await fireEvent.press(list)))
    await act(async () => void (await fireEvent.press(screen.getByRole('radio', { name }))))
  }
  await press('Remove Tamil')
  expect(await grabmux.getSettings()).toMatchObject({ subtitleLanguages: ['en'] })
  await act(async () => void (await grabmux.setSettings({ subtitleLanguages: ['en', 'ta'] })))
  /* eslint-disable-next-line @typescript-eslint/no-require-imports */
  const { useAppStore } =
    require('@shared/ui/app/app-store') as typeof import('@shared/ui/app/app-store')
  await act(() => useAppStore.getState().loadSettings())
  await act(async () => show({ ...video, id: 'kites_00002' }))
  expect(
    screen.getByRole('button', {
      name: 'Options: English (automatic) subtitles, no Tamil subtitles, whole video',
    }),
  ).toBeOnTheScreen()
})
