import type { ListEntry, ListReply } from '@shared/api'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import type { ComponentType } from 'react'
import { AppState, BackHandler } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import '../native/engine'

// The real screen and the real queue. Only the reading of the playlist is played, see
// desktop/tests/window/playlists.spec.ts for that part, which both apps share.
const LINK = 'https://www.youtube.com/playlist?list=PLkites_0000001'

const entry = (place: number): ListEntry => ({
  id: `works_${String(place).padStart(5, '0')}`,
  title: place % 7 ? `Kites ${place}` : null,
  durationSeconds: place % 7 ? 60 + place : null,
  thumbnailUrl: null,
  problem: place % 7 ? null : 'private',
})
const entries = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => entry(from + index))
const listOf = (count: number, all: number, isCutOff = false): ListReply => ({
  status: 'ok',
  title: 'Kites',
  owner: 'Sample channel',
  count: all,
  entries: count ? entries(1, count) : [],
  isComplete: count === all,
  isCutOff,
})

let App: ComponentType
beforeAll(async () => {
  globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
  globalThis.grabmux = startBackend({
    version: '1.0.0',
    isRelease: false,
    databaseName: 'playlists.db',
  }).client
  await grabmux.setSettings({ noticeRead: true })
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  App = (require('@/app') as typeof import('@/app')).App
})
let goBack: () => unknown
beforeEach(() => {
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_name, listener) => {
    goBack = listener as () => unknown
    return { remove: () => undefined }
  })
  jest.spyOn(AppState, 'addEventListener').mockImplementation(() => ({ remove: () => undefined }))
  jest.spyOn(grabmux, 'closeList').mockResolvedValue(null)
})
afterEach(async () => {
  await act(async () => void goBack())
  jest.restoreAllMocks()
})

const press = async (name: string | RegExp, role = 'button') =>
  act(async () => void (await fireEvent.press(screen.getByRole(role as 'button', { name }))))
const type = (label: string, text: string) =>
  act(async () => void (await fireEvent.changeText(screen.getByLabelText(label), text)))
const only = async (text: string) => {
  await type('Only these numbers', text)
  await press('Only these')
}
const add = (videos: string) => screen.getByRole('button', { name: `Add ${videos} to queue` })

async function openList(reply: ListReply) {
  const asked = jest.spyOn(grabmux, 'openList').mockResolvedValue(reply)
  await render(<App />)
  await type('Video link', `${LINK}&si=who-shared-it`)
  await waitFor(() => expect(asked).toHaveBeenCalledWith({ link: LINK }))
}

it('shows a playlist, and adds the ticked videos to the queue', async () => {
  await openList(listOf(8, 8))
  expect(await screen.findByRole('header', { name: 'Kites' })).toBeOnTheScreen()
  expect(screen.getByText('Sample channel, 8 videos')).toBeOnTheScreen()
  expect(screen.getAllByRole('checkbox')).toHaveLength(7)
  expect(screen.getByText('7. Video without a name')).toBeOnTheScreen()
  expect(screen.getByText('Private')).toBeOnTheScreen()
  expect(add('7 videos')).toBeEnabled()

  await press('None')
  expect(add('0 videos')).toBeDisabled()
  await press(/^2\. Kites 2/, 'checkbox')
  expect(add('1 video')).toBeEnabled()
  await only('first')
  expect(screen.getByRole('alert')).toHaveTextContent(/Write the numbers like 5 to 20/)
  await only('6 to 8')
  expect(add('2 videos')).toBeEnabled()

  await press('Add 2 videos to queue')
  await waitFor(async () =>
    expect((await grabmux.getQueue()).items.map(({ title }) => title)).toEqual([
      'Kites 6',
      'Kites 8',
    ]),
  )
  await waitFor(() => expect(screen.queryByText('Sample channel, 8 videos')).toBeNull())
})

it('shows a long playlist in parts, and keeps what was chosen for the later ones', async () => {
  let answer: (part: Awaited<ReturnType<typeof grabmux.moreOfList>>) => void = () => undefined
  const more = jest
    .spyOn(grabmux, 'moreOfList')
    .mockImplementation(() => new Promise((done) => (answer = done)))
  await openList(listOf(100, 900))
  expect(await screen.findByText('100 videos so far...')).toBeOnTheScreen()
  expect(more).toHaveBeenCalledWith({ from: 100 })
  await only('90 to 110')
  // Without 91 and 98, which are private.
  expect(add('9 videos')).toBeEnabled()
  await act(async () => answer({ entries: entries(101, 900), isComplete: true, isCutOff: false }))
  // Also without 105.
  expect(add('18 videos')).toBeEnabled()
  expect(screen.queryByText(/videos so far/)).toBeNull()
  // Not all of them are drawn.
  expect(screen.getAllByRole('checkbox').length).toBeLessThan(100)
})

it('says that a playlist is empty, hidden or cut off', async () => {
  await openList(listOf(0, 0))
  expect(await screen.findByText('This playlist has no videos.')).toBeOnTheScreen()
  expect(add('0 videos')).toBeDisabled()
  await act(async () => void goBack())

  const message = 'YouTube does not show this playlist. It is private, or the link is wrong.'
  await openList({ status: 'rejected', message })
  expect(await screen.findByRole('alert')).toHaveTextContent(message)
  await act(async () => void goBack())

  await openList(listOf(3, 3, true))
  expect(await screen.findByRole('alert')).toHaveTextContent(/^The rest of this playlist/)
  expect(add('3 videos')).toBeEnabled()
})
