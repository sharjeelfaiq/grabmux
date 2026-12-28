import { FAVOURITES } from '@shared/api'
import { HistoryStore } from '@shared/backend/database/history'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import type { ComponentType } from 'react'
import { startBackend } from '@/backend/start-backend'
import { openDatabase } from '@/backend/open-database'
import engine from '../../native/engine'

// The real screen and storage.
const DATABASE = 'favourites.db'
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
const inLine = (name: string) => within(screen.getByLabelText('Collections')).getByText(name)
const pressInLine = (name: string) => act(async () => void (await fireEvent.press(inLine(name))))
const shown = () =>
  ['Kites', 'Boats', 'Hills'].filter((title) =>
    screen.queryByRole('button', { name: `More: ${title}` }),
  )
const favourites = () =>
  history.list().flatMap((one) => (one.collections.includes(FAVOURITES.id) ? one.title : []))

it('marks a video in its menu, and shows the favourites before all collections', async () => {
  await render(<App />)
  await waitFor(() => expect(button('More: Kites')).toBeOnTheScreen())
  expect(screen.queryByLabelText('Collections')).toBeNull()
  await press('More: Kites')
  await press('Add to favourites: Kites')
  await waitFor(() => expect(inLine('Favourites')).toBeOnTheScreen())
  expect(favourites()).toEqual(['Kites'])
  expect(button(/: Kites, favourite$/)).toBeOnTheScreen()
  await pressInLine('Favourites')
  expect(shown()).toEqual(['Kites'])
})

it('has a place among the collections, without a name to change', async () => {
  await render(<App />)
  await waitFor(() => expect(button('Edit collections')).toBeOnTheScreen())
  await press('Edit collections')
  await fireEvent.changeText(screen.getByLabelText('Name of a new collection'), 'favourites')
  await press('Make')
  expect(screen.getByText('You have a collection with this name already.')).toBeOnTheScreen()
  await press(/^Favourites: 1 video$/)
  expect(screen.queryByLabelText('Name')).toBeNull()
  for (const name of ['Move up', 'Move down', 'Remove collection']) {
    expect(screen.queryByRole('button', { name })).toBeNull()
  }
  await act(
    async () => void (await fireEvent.press(screen.getByRole('checkbox', { name: 'Hills' }))),
  )
  await press('Save choice')
  await waitFor(() => expect(favourites().sort()).toEqual(['Hills', 'Kites']))
})

it('can be told apart from a collection of the user with the same name', async () => {
  history.collections.change({ do: 'add', name: 'Favourites', videos: [] })
  await render(<App />)
  await waitFor(() => expect(inLine('Favourites')).toBeOnTheScreen())
  expect(inLine('Favourites (heart)')).toBeOnTheScreen()
  await pressInLine('Favourites (heart)')
  await press('More: Kites')
  await press('Remove from favourites: Kites')
  await waitFor(() => expect(shown()).toEqual(['Hills']))
  // Its file and its place in the history stay.
  expect(history.list()).toHaveLength(3)
})
