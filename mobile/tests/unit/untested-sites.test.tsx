import type { DetailsReply, Video } from '@shared/api'
import { linkIn } from '@/backend/opened-link'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { ComponentType } from 'react'
import { linkField } from './screens'

// What such a page may do is tested in only-public.test.ts, and the rest in desktop/tests.
let App: ComponentType
let Settings: ComponentType
beforeAll(async () => {
  globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
  const later = jest.spyOn(globalThis, 'setTimeout').mockReturnValue(undefined as never)
  jest.requireActual<typeof import('@/start')>('@/start').start({ databaseName: 'untested.db' })
  later.mockRestore()
  App = jest.requireActual<typeof import('@/app')>('@/app').App
  Settings = jest.requireActual<typeof import('@/components/settings/internet-settings')>(
    '@/components/settings/internet-settings',
  ).InternetSettings
  await grabmux.setSettings({ noticeRead: true })
})

const LINK = 'https://films.example/kites/red'
const quality = { resolution: 720, label: '720p', estimatedBytes: null }
const video: Video = {
  ...{ id: 'other:films.example/kites/red', title: 'Red kites', channel: null },
  ...{ durationSeconds: 100, thumbnailUrl: null, hasPicture: true, qualities: [quality] },
  ...{ compatible: quality, isPartlyProtected: false, heldBack: null, chapters: [], subtitles: [] },
  ...{ audio: null, audioM4a: null, isOnlyWhole: true },
}
const TITLE = 'Grabmux has not been tested with films.example'
const paste = async (link: string) => {
  const field = await linkField()
  await act(async () => void (await fireEvent.changeText(field, link)))
  await act(async () => void (await fireEvent(field, 'submitEditing')))
}
const answer = (reply: DetailsReply) => jest.spyOn(grabmux, 'readDetails').mockResolvedValue(reply)

it('opens the page of an untested site only after the notice', async () => {
  const read = answer({ status: 'ok', video })
  await render(<App />)
  await paste(linkIn(`Look at this: ${LINK}`)!)
  expect(await screen.findByText(TITLE)).toBeOnTheScreen()
  expect(screen.getByText(/paid and private videos stay out/)).toBeOnTheScreen()
  expect(read).not.toHaveBeenCalled()
  await act(
    async () => void (await fireEvent.press(screen.getByRole('button', { name: 'Try it' }))),
  )
  expect(await screen.findByText('Red kites')).toBeOnTheScreen()
  expect(read).toHaveBeenCalledWith(LINK, { isUntested: true })
})

it('lets the user turn these sites off', async () => {
  await render(<Settings />)
  const setting = await screen.findByRole('switch', { name: 'Try untested websites' })
  expect(setting).toBeChecked()
  await act(async () => void (await fireEvent.press(setting)))
  expect(await grabmux.getSettings()).toMatchObject({ untestedSites: false })
})

it('refuses them then, in the page and behind it', async () => {
  jest.restoreAllMocks()
  await render(<App />)
  await paste(LINK)
  expect(screen.queryByText(TITLE)).toBeNull()
  expect(await screen.findByText(/You can allow others in Settings/)).toBeOnTheScreen()
  const reply = await grabmux.readDetails(LINK, { isUntested: true })
  expect(reply).toMatchObject({ status: 'rejected' })
})
