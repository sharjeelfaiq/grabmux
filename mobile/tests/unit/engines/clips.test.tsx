import type { Video } from '@shared/api'
import { linkIn } from '@/backend/opened-link'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { ComponentType } from 'react'
import { linkField } from '../screens'

// How a clip is read and what becomes of it is tested in desktop/tests.
let App: ComponentType
beforeAll(async () => {
  globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
  const later = jest.spyOn(globalThis, 'setTimeout').mockReturnValue(undefined as never)
  jest.requireActual<typeof import('@/start')>('@/start').start({ databaseName: 'clips.db' })
  later.mockRestore()
  App = jest.requireActual<typeof import('@/app')>('@/app').App
  await grabmux.setSettings({ noticeRead: true })
})

const quality = { resolution: 1080, label: '1080p', estimatedBytes: null }
const video: Video = {
  ...{ id: 'whole_00001', title: 'Red kites', channel: null, durationSeconds: 100 },
  ...{ thumbnailUrl: null, hasPicture: true, qualities: [quality], compatible: quality },
  ...{ isPartlyProtected: false, heldBack: null, chapters: [], subtitles: [] },
  ...{ audio: null, audioM4a: null },
}
const press = (name: string) =>
  act(async () => void (await fireEvent.press(screen.getByRole('button', { name }))))

async function open(link: string, change: Partial<Video> = {}) {
  const reply = { status: 'ok', video: { ...video, ...change } } as const
  jest.spyOn(grabmux, 'readDetails').mockResolvedValue(reply)
  await render(<App />)
  const field = await linkField()
  await act(async () => void (await fireEvent.changeText(field, link)))
  await screen.findByText('Red kites')
}
const options = () => screen.getByRole('button', { name: /^Options/ })

it('opens a clip as this part of its video, and offers all of it', async () => {
  const link = linkIn('A clip: https://youtube.com/clip/UgkxMadeUpClip01?si=x')!
  await open(link, { clip: { start: 29, end: 39.7 } })
  expect(screen.getByText('This link is a clip, 0:29 to 0:39.7.')).toBeOnTheScreen()
  expect(options()).toHaveTextContent(/0:29 to 0:39.7/)
  await press('Save the whole video')
  expect(options()).toHaveTextContent(/whole video/)
  await press('Save only the clip')
  expect(options()).toHaveTextContent(/0:29 to 0:39.7/)
})

it('offers the start time of a shared link, and changes nothing by itself', async () => {
  await open(linkIn('Look at this https://youtu.be/whole_00001?t=1m5s.')!)
  expect(options()).toHaveTextContent(/whole video/)
  await press('Save from 1:05')
  expect(options()).toHaveTextContent(/1:05 to the end/)
})

it('says nothing about a time after the end', async () => {
  await open(linkIn('grabmux://video/whole_00001?t=5000')!)
  expect(screen.queryByText(/^This link starts/)).toBeNull()
})
