import type { ListEntry, ListReply } from '@shared/api'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import type { ComponentType } from 'react'
import { AppState, BackHandler } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import '../native/engine'

// The real screen and the real queue. Only the reading of the channel is played, see
// desktop/tests/window/channels.spec.ts for that part, which both apps share.
const CHANNEL = 'https://www.youtube.com/@kites'
const LIST = 'https://www.youtube.com/playlist?list=PLkites_0000001'

const entry = (id: string, more: Partial<ListEntry> = {}): ListEntry => ({
  id,
  title: `Kites ${id}`,
  durationSeconds: 60,
  thumbnailUrl: null,
  problem: null,
  playlist: null,
  ...more,
})
const reply = (entries: ListEntry[], title = 'Kites'): ListReply => ({
  status: 'ok',
  title,
  owner: null,
  count: null,
  entries,
  isComplete: true,
  isCutOff: false,
})
const videos = (count: number, kind = 'works') =>
  Array.from({ length: count }, (_, index) => {
    const id = `${kind}_${String(index + 1).padStart(5, '0')}`
    return entry(id, index === 1 ? { problem: 'members-only' } : {})
  })

let App: ComponentType
let goBack: () => unknown
beforeAll(async () => {
  globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
  globalThis.grabmux = startBackend({
    version: '1.0.0',
    isRelease: false,
    databaseName: 'channels.db',
  }).client
  await grabmux.setSettings({ noticeRead: true })
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  App = (require('@/app') as typeof import('@/app')).App
})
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
const save = (count: string) => screen.getByRole('button', { name: `Download ${count}` })

/** What a channel has, by the address of each part. */
async function openChannel(parts: Record<string, ListReply>) {
  const names = ['shorts', 'streams', 'playlists'] as const
  jest
    .spyOn(grabmux, 'channelTabs')
    .mockResolvedValue(names.filter((name) => `${CHANNEL}/${name}` in parts))
  jest
    .spyOn(grabmux, 'openList')
    .mockImplementation(({ link }) => Promise.resolve(parts[link] ?? { status: 'no-tab' }))
  await render(<App />)
  // The link of the test before is still there.
  for (const text of ['', CHANNEL]) {
    await act(
      async () => void (await fireEvent.changeText(screen.getByLabelText('Video link'), text)),
    )
  }
}

it('shows a large channel, and asks before it saves very many', async () => {
  await openChannel({
    [`${CHANNEL}/videos`]: reply(videos(400)),
    [`${CHANNEL}/shorts`]: reply(videos(3, 'short')),
  })
  expect(await screen.findByRole('header', { name: 'Kites' })).toBeOnTheScreen()
  expect(screen.getByText('400 videos')).toBeOnTheScreen()
  expect(screen.getByText('For members of the channel')).toBeOnTheScreen()
  expect(save('10 videos')).toBeEnabled()
  await press('Newest 50')
  expect(save('50 videos')).toBeEnabled()
  await press('All')
  await press('Add to queue')
  expect(screen.getByRole('alert')).toHaveTextContent(/^399 videos can take many hours\. Roughly/)
  expect((await grabmux.getQueue()).items).toEqual([])
  await press('Choose fewer')

  await press('Shorts', 'radio')
  expect(await screen.findByText('3 videos')).toBeOnTheScreen()
  await press('Add to queue')
  await waitFor(async () =>
    expect(await grabmux.getQueue()).toMatchObject({
      groups: [{ name: 'Kites' }],
      items: [{ videoId: 'short_00001' }, { videoId: 'short_00003' }],
    }),
  )
})

it('opens a playlist of a channel without videos and Shorts, and goes back', async () => {
  await openChannel({
    [`${CHANNEL}/playlists`]: reply([
      entry('PLkites_0000001', { title: 'At sea', playlist: LIST }),
    ]),
    [LIST]: reply(videos(4), 'At sea'),
  })
  expect(await screen.findByText('1 playlist')).toBeOnTheScreen()
  expect(screen.queryByRole('radiogroup', { name: 'Parts of the channel' })).toBeNull()
  expect(screen.queryByRole('button', { name: /^Download/ })).toBeNull()
  await press('At sea')
  expect(await screen.findByRole('header', { name: 'At sea' })).toBeOnTheScreen()
  expect(save('3 videos')).toBeEnabled()
  await press('Back to the playlists')
  expect(await screen.findByText('1 playlist')).toBeOnTheScreen()
})

it('says that a channel is empty', async () => {
  await openChannel({ [CHANNEL]: reply([], 'Quiet') })
  expect(await screen.findByText('This channel has no videos.')).toBeOnTheScreen()
  expect(save('0 videos')).toBeDisabled()
})
