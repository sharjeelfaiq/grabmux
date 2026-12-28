import type { ListEntry } from '@shared/api'
import { KeptListStore } from '@shared/backend/database/kept-lists'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import type { ComponentType } from 'react'
import { startBackend } from '@/backend/start-backend'
import { openDatabase } from '@/backend/open-database'
import engine from '../../native/engine'
import { openTab } from '../screens'

// The real screen, queue and storage. Only the site is played, see
// desktop/tests/unit/lists/kept-lists.test.ts for how new videos are found, which both apps share.
const DATABASE = 'kept.db'
const link = (name: string) => `https://www.youtube.com/${name}`
const entry = (id: string): ListEntry => ({
  id,
  title: `Video ${id}`,
  durationSeconds: 60,
  publishedOn: null,
  thumbnailUrl: null,
  problem: null,
  list: null,
  channel: null,
})

let App: ComponentType
let kept: KeptListStore
beforeAll(async () => {
  globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
  // What an earlier start of the app has left.
  kept = new KeptListStore(openDatabase(DATABASE, engine.folders().files))
  const quality = { kind: 'best' } as const
  kept.add({ link: link('@kites/shorts'), title: 'Kites', quality }, ['works_00001'])
  kept.add({ link: link('playlist?list=PLboats_0000001'), title: 'Boats', quality }, [])
  globalThis.grabmux = startBackend({
    version: '1.0.0',
    isRelease: false,
    databaseName: DATABASE,
  }).client
  await grabmux.setSettings({ noticeRead: true })
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  App = (require('@/app') as typeof import('@/app')).App
})
afterEach(() => jest.restoreAllMocks())

const press = async (name: string, role = 'button') =>
  act(async () => void (await fireEvent.press(screen.getByRole(role as 'button', { name }))))

/** What the site answers for each list, by its title. */
function site(answers: Record<string, string[] | 'gone'>) {
  const read = jest.spyOn(grabmux, 'lookForNew').mockImplementation(async ({ id }) => {
    const { title } = kept.list().find((list) => list.id === id)!
    const answer = answers[title] ?? []
    if (answer === 'gone') kept.setGone(id)
    else kept.setFindings(id, title, { known: [], taken: [], found: answer.map(entry) })
    return Promise.resolve({ lists: kept.list(), failure: null })
  })
  return read
}

it('looks for new videos when asked, and saves the chosen ones', async () => {
  const read = site({ Kites: ['fresh_00001', 'fresh_00002'], Boats: 'gone' })
  await render(<App />)
  await openTab('Downloading')
  await press('Following: 2')
  expect(await screen.findByText('Kites, Shorts')).toBeOnTheScreen()
  expect(read).not.toHaveBeenCalled()
  await press('Look for new videos in all')
  const show = 'Show 2 new videos: Kites, Shorts'
  expect(await screen.findByRole('button', { name: show })).toBeOnTheScreen()
  expect(screen.getByText(/deleted, made private or renamed/)).toBeOnTheScreen()
  expect(read).toHaveBeenCalledTimes(2)

  await press(show)
  const videos = await screen.findByLabelText('Videos of the list')
  const [first] = within(videos).getAllByRole('checkbox')
  await act(async () => void (await fireEvent.press(first!)))
  await press('Later: Add to queue')
  await waitFor(() => expect(kept.list().find(({ title }) => title === 'Kites')?.found).toBe(1))
  expect((await grabmux.getQueue()).items.map(({ videoId }) => videoId)).toEqual(['fresh_00002'])
  // The video is in the list of the downloads, which opened. This line says what is still new.
  await press('Following: 1 new video')
  const last = 'Show 1 new video: Kites, Shorts'
  expect(await screen.findByRole('button', { name: last })).toBeOnTheScreen()

  await press(last)
  await press('Do not show these again')
  expect(await screen.findByText(/^Nothing new\. Grabmux looked today/)).toBeOnTheScreen()
  expect(read).toHaveBeenCalledTimes(2)
})

it('saves new videos by itself when the user wants that, and lets Android call it', async () => {
  const setAlarm = jest.spyOn(engine, 'setAlarm')
  await render(<App />)
  await press('Change: Boats')
  expect(screen.getByRole('radio', { name: 'Only when I ask' })).toBeChecked()
  expect(screen.getByText(/^Nothing is saved by itself/)).toBeOnTheScreen()
  await press('Once a week', 'radio')
  expect(screen.getByText(/^Only videos that come after this choice/)).toBeOnTheScreen()
  // Android has called it, and it knows what is old.
  const { id } = kept.list().find(({ title }) => title === 'Boats')!
  await press('Save choice')
  await waitFor(() => expect(kept.follow(id)).toMatchObject({ every: 'week', at: '18:00' }))
  kept.setFollow(id, { ...kept.follow(id)!, passed: [], waits: null, nextAt: Date.now() + 9e7 })
  await press('Pause: Boats')
  expect(await screen.findByText('Saving by itself is paused.')).toBeOnTheScreen()
  await press('Go on by itself: Boats')
  expect(await screen.findByText(/^New videos are saved by themselves/)).toBeOnTheScreen()
  await waitFor(() => expect(setAlarm.mock.lastCall).toContain('Looking for new videos'))
})

it('changes and removes a list', async () => {
  await render(<App />)
  // Two buttons are in view already: Look for new videos and Pause.
  await press('More: Boats')
  await press('Change: Boats')
  const folder = screen.getByLabelText('Folder in the save folder')
  await act(async () => void (await fireEvent.changeText(folder, 'At sea')))
  await press('Save choice')
  expect(await screen.findByText(/, folder At sea$/)).toBeOnTheScreen()

  await press('More: Boats')
  await press('Change: Boats')
  await press('Remove list')
  expect(screen.getByText(/Your files and the history stay\./)).toBeOnTheScreen()
  await press('Yes, remove list')
  await waitFor(() => expect(screen.queryByText('Boats')).toBeNull())
  expect(kept.list().map(({ title }) => title)).toEqual(['Kites'])
})
