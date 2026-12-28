import type { HistoryList } from '@shared/api'
import { HistoryStore } from '@shared/backend/database/history'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import type { ComponentType } from 'react'
import { startBackend } from '@/backend/start-backend'
import { openDatabase } from '@/backend/open-database'
import engine from '../../native/engine'

// The real screen and storage. How the collections are kept is tested in
// desktop/tests/unit/saved/collections.test.ts, which both apps share.
const DATABASE = 'collections.db'
const best = { kind: 'best' } as const

let App: ComponentType
let history: HistoryStore
beforeAll(async () => {
  globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
  history = new HistoryStore(openDatabase(DATABASE, engine.folders().files))
  for (const title of ['Kites', 'Boats', 'Hills']) {
    history.add({ id: `${title}_000001`, title, durationSeconds: 60 }, best, `content://${title}`)
  }
  globalThis.grabmux = startBackend({
    version: '1.0.0',
    isRelease: true,
    databaseName: DATABASE,
  }).client
  await grabmux.setSettings({ noticeRead: true })
  App = jest.requireActual<typeof import('@/app')>('@/app').App
})

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const press = (name: string | RegExp) => act(async () => void (await fireEvent.press(button(name))))
const tick = (name: string) => screen.getByRole('checkbox', { name })
const pressTick = (name: string) => act(async () => void (await fireEvent.press(tick(name))))
const inLine = (name: string) => within(screen.getByLabelText('Collections')).getByText(name)
const shown = () =>
  ['Kites', 'Boats', 'Hills'].filter((title) =>
    screen.queryByRole('button', { name: `More: ${title}` }),
  )
const stored = (): HistoryList[number]['collections'][] =>
  history.list().map(({ collections }) => collections)

it('sorts saved videos into collections, without a new button before the first one', async () => {
  await render(<App />)
  await waitFor(() => expect(button('More: Kites')).toBeOnTheScreen())
  expect(screen.queryByLabelText('Collections')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Edit collections' })).toBeNull()

  await press('More: Kites')
  await press('Collections: Kites')
  expect(button('Make and add')).toBeDisabled()
  await fireEvent.changeText(screen.getByLabelText('Name of a new collection'), 'Study')
  await press('Make and add')
  await waitFor(() => expect(tick('Study')).toBeChecked())
  await press('Done')
  await act(async () => void (await fireEvent.press(inLine('Study'))))
  expect(shown()).toEqual(['Kites'])

  await press('Edit collections')
  await press(/^Study: /)
  await fireEvent.changeText(screen.getByLabelText('Search your saved videos'), 'hill')
  expect(screen.queryByRole('checkbox', { name: 'Boats' })).toBeNull()
  await pressTick('Hills')
  await fireEvent.changeText(screen.getByLabelText('Search your saved videos'), '')
  await pressTick('Kites')
  await fireEvent.changeText(screen.getByLabelText('Name'), 'Evening')
  await press('Save choice')
  await waitFor(() => expect(shown()).toEqual(['Hills']))
  expect(inLine('Evening')).toBeOnTheScreen()
  expect(stored().flat()).toHaveLength(1)
})

it('finds words in the open collection first', async () => {
  await render(<App />)
  await waitFor(() => expect(button('Edit collections')).toBeOnTheScreen())
  await press('Search')
  await fireEvent.changeText(screen.getByLabelText('Video link'), 'i')
  expect(screen.getByText('Saved, in Evening')).toBeOnTheScreen()
  expect(shown()).toEqual(['Kites', 'Hills'])
  await press('Back')
})

it('removes a collection and keeps its videos', async () => {
  await render(<App />)
  await waitFor(() => expect(button('Edit collections')).toBeOnTheScreen())
  await press('Edit collections')
  await press(/^Evening: /)
  await press('Remove collection')
  expect(screen.getByText(/Its videos and files stay/)).toBeOnTheScreen()
  await press('Yes, remove collection')
  await waitFor(() => expect(shown()).toEqual(['Kites', 'Boats', 'Hills']))
  expect(screen.queryByRole('button', { name: 'Edit collections' })).toBeNull()
  expect(stored().flat()).toEqual([])
})
