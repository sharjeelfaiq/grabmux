import type { ListEntry, SearchReply } from '@shared/api'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import type { ComponentType } from 'react'
import { startBackend } from '@/backend/start-backend'
import '../../native/engine'
import { linkField, targetOf } from '../screens'

// The real screen and the real queue. Only the search itself is played, see
// desktop/tests/unit/search/search.test.ts for that part, which both apps share.
const entry = (id: string, more: Partial<ListEntry> = {}): ListEntry => ({
  id,
  title: `Kite ${id}`,
  durationSeconds: 61,
  publishedOn: null,
  thumbnailUrl: null,
  problem: null,
  list: null,
  channel: 'Someone',
  ...more,
})
const LIST = 'https://www.youtube.com/playlist?list=PLkites_0000001'

let App: ComponentType
beforeAll(async () => {
  globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
  globalThis.grabmux = startBackend({
    version: '1.0.0',
    isRelease: false,
    databaseName: 'search.db',
  }).client
  await grabmux.setSettings({ noticeRead: true })
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  App = (require('@/app') as typeof import('@/app')).App
})
afterEach(() => jest.restoreAllMocks())

const press = async (name: string | RegExp, role = 'button') =>
  act(async () => void (await fireEvent.press(screen.getByRole(role as 'button', { name }))))
async function type(words: string) {
  await render(<App />)
  const field = await linkField()
  await act(async () => void (await fireEvent.changeText(field, words)))
}
/** What each question is answered with, one after the other. */
function site(...replies: SearchReply[]) {
  const search = jest.spyOn(grabmux, 'search')
  for (const reply of replies) search.mockResolvedValueOnce(reply)
  return search
}

it('searches on a press, and adds results to the queue', async () => {
  const search = site(
    {
      status: 'ok',
      entries: [
        entry('live_000001', { problem: 'live' }),
        entry('list', { title: 'All kites', list: LIST }),
        entry('kites_00001'),
        entry('kites_00002'),
      ],
    },
    { status: 'ok', entries: [entry('kites_00002'), entry('kites_00003')] },
    { status: 'ok', entries: [] },
  )
  await type('red kites')
  expect(screen.getByText(/Your words go to YouTube only when/)).toBeOnTheScreen()
  expect(search).not.toHaveBeenCalled()
  await press('Search YouTube')
  expect(search).toHaveBeenCalledWith({ words: 'red kites', from: 0 })
  expect(await screen.findByText('Live now, Someone, 1:01')).toBeOnTheScreen()
  expect(screen.getByText('Playlist, Someone, 1:01')).toBeOnTheScreen()
  expect(screen.getAllByRole('checkbox').map(targetOf)).toEqual([
    { width: 48, height: 72 },
    { width: 48, height: 72 },
  ])

  await press('Show more results')
  expect(search).toHaveBeenLastCalledWith({ words: 'red kites', from: 4 })
  expect(await screen.findAllByRole('checkbox')).toHaveLength(3)
  await press('Show more results')
  expect(await screen.findByText('YouTube has no more results.')).toBeOnTheScreen()

  await press('For the queue: Kite kites_00003', 'checkbox')
  await press('Add 1 video to queue')
  await waitFor(async () =>
    expect((await grabmux.getQueue()).items).toMatchObject([{ videoId: 'kites_00003' }]),
  )
  expect(screen.queryByText('Results for red kites')).toBeNull()
})

it('says when nothing was found, and when there is no connection', async () => {
  site(
    { status: 'failed', failure: { kind: 'network', site: 'youtube', log: null } },
    { status: 'ok', entries: [] },
  )
  await type('red kites')
  await press('Search YouTube')
  expect(await screen.findByRole('header', { name: /could not be reached/ })).toBeOnTheScreen()
  await press('Try again')
  expect(await screen.findByText('YouTube found nothing for these words.')).toBeOnTheScreen()
  await press('Close')
})
