import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { HistoryStore } from '@shared/backend/database/history'
import { ALL_STEPS } from '@shared/facts/usage/steps'
import { QUESTION, SEE_ALL, SHARE_USE } from '@shared/facts/usage/question'
import type { ComponentType } from 'react'
import { AppState } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import { openDatabase } from '@/backend/open-database'
import engine from '../../native/engine'
import { openTab, targetOf } from '../screens'

// The real screens and storage, and a server that does not exist.
const ADDRESS = 'http://127.0.0.1:9/'
const DATABASE = 'usage.db'
const test = { key: 'made-up-key', address: ADDRESS }

let App: ComponentType
let useAppStore: (typeof import('@shared/ui/app/app-store'))['useAppStore']
let useUsageStore: (typeof import('@shared/ui/usage/usage-store'))['useUsageStore']
let useStatusStore: (typeof import('@/features/statuses/status-store'))['useStatusStore']
const sent: { event: string; distinct_id: string; properties: object }[] = []
const others: string[] = []
let isBlocked = false

const start = (usage?: typeof test, databaseName = DATABASE) => {
  globalThis.grabmux = startBackend({
    version: '1.2.0',
    isRelease: usage === undefined,
    databaseName,
    ...(usage && { usage }),
  }).client
}
const save = (from: number, to: number, databaseName = DATABASE) => {
  const history = new HistoryStore(openDatabase(databaseName, engine.folders().files))
  for (let i = from; i < to; i++) {
    const video = { id: `kites_0000${i}`, title: `Kites ${i}`, durationSeconds: 60 }
    history.add(video, { kind: 'best' }, `a://${i}`)
  }
}
beforeAll(() => {
  Object.assign(AppState, { currentState: 'active' })
  globalThis.fetch = ((address: string, init?: RequestInit) => {
    if (address !== ADDRESS) others.push(address)
    if (address !== ADDRESS || isBlocked) return Promise.reject(new Error('No internet in tests'))
    sent.push(JSON.parse(init?.body as string) as (typeof sent)[number])
    return Promise.resolve(new Response('{}'))
  }) as typeof fetch
  start(undefined, 'no-key.db')
  App = jest.requireActual<typeof import('@/app')>('@/app').App
  ;({ useAppStore } = jest.requireActual<typeof import('@shared/ui/app/app-store')>(
    '@shared/ui/app/app-store',
  ))
  ;({ useUsageStore } = jest.requireActual<typeof import('@shared/ui/usage/usage-store')>(
    '@shared/ui/usage/usage-store',
  ))
  ;({ useStatusStore } = jest.requireActual<typeof import('@/features/statuses/status-store')>(
    '@/features/statuses/status-store',
  ))
})
afterEach(() => void sent.splice(0))

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const press = (name: string | RegExp) => act(async () => void (await fireEvent.press(button(name))))
const question = () => screen.queryByText(QUESTION.text)
const toggle = () => screen.getByRole('switch', { name: new RegExp(`^${SHARE_USE.name}`) })
const turn = () => act(async () => void (await fireEvent.press(toggle())))
const events = () => sent.map(({ event }) => event)
/** Opens Saved anew, which is the only moment for the card. */
async function comeBack() {
  await openTab(/^Downloading/)
  await openTab(/^Saved/)
}
async function open() {
  useAppStore.setState({ page: 'home' })
  await render(<App />)
  await waitFor(() => expect(button('Settings')).toBeOnTheScreen())
}

it('asks nothing, shows nothing and sends nothing without a key', async () => {
  save(0, 5, 'no-key.db')
  await grabmux.setSettings({ noticeRead: true })
  await open()
  await comeBack()
  expect(question()).toBeNull()
  await press('Settings')
  expect(screen.queryByText(SHARE_USE.name)).toBeNull()
  expect(screen.queryByText(SEE_ALL)).toBeNull()
  expect(await grabmux.getUsage()).toBeNull()
  expect(await grabmux.answerUsage({ isYes: true })).toBeNull()
  await grabmux.noteUsage({ step: 'choices' })
  expect(others.filter((address) => address.includes('posthog'))).toEqual([])
  expect(sent).toEqual([])
})

it('does not ask before the third saved video', async () => {
  save(0, 2)
  start(test)
  await grabmux.setSettings({ noticeRead: true })
  await open()
  await comeBack()
  expect(question()).toBeNull()
})

it('asks then, shows all steps first, and sends only after the yes', async () => {
  save(2, 3)
  await open()
  await act(() => useUsageStore.getState().load())
  await comeBack()
  await waitFor(() => expect(question()).toBeOnTheScreen())
  for (const name of [QUESTION.yes, QUESTION.no, SEE_ALL]) {
    expect(targetOf(button(name)).height).toBeGreaterThanOrEqual(48)
  }
  // Both answers look the same.
  expect(button(QUESTION.yes).props['style']).toEqual(button(QUESTION.no).props['style'])
  await press(SEE_ALL)
  for (const line of ALL_STEPS) expect(screen.getByText(line)).toBeOnTheScreen()
  expect(screen.getByText('Nothing was sent since you opened Grabmux.')).toBeOnTheScreen()
  await press('Close')
  expect(sent).toEqual([])
  await press(QUESTION.yes)
  expect(question()).toBeNull()
  await act(() => grabmux.noteUsage({ step: 'link', value: 'share' }))
  await waitFor(() => expect(events()).toEqual(['link share']))
  expect(sent[0]!.properties).toMatchObject({ system: 'Android', version: '1.2.0' })
})

it('switches off at once in Settings, and shows what was sent', async () => {
  await open()
  await press('Settings')
  expect(toggle()).toBeChecked()
  await press(new RegExp(`^${SEE_ALL}`))
  expect(screen.getByText('A link was added: with Share')).toBeOnTheScreen()
  await turn()
  expect(toggle()).not.toBeChecked()
  sent.splice(0)
  await act(() => grabmux.noteUsage({ step: 'choices' }))
  expect(sent).toEqual([])
  await turn()
  expect(toggle()).toBeChecked()
})

it('tells only that the page for statuses was opened', async () => {
  await open()
  await act(() => useStatusStore.setState({ isOpen: true }))
  await waitFor(() => expect(events()).toContain('function statuses'))
  await act(() => useStatusStore.setState({ isOpen: false }))
})

it('goes on without a message when the address is blocked', async () => {
  isBlocked = true
  await open()
  await act(() => grabmux.noteUsage({ step: 'choices' }))
  expect(screen.queryByRole('alert')).toBeNull()
  expect(sent).toEqual([])
  isBlocked = false
  await act(() => grabmux.noteUsage({ step: 'download', value: 'sound' }))
  await waitFor(() => expect(events()).toEqual(['download sound']))
})

it('has another number after a new start, and keeps the yes', async () => {
  const numberOf = async () => {
    sent.splice(0)
    await grabmux.noteUsage({ step: 'choices' })
    await waitFor(() => expect(sent).toHaveLength(1))
    return sent[0]!.distinct_id
  }
  const before = await numberOf()
  start(test)
  expect(await numberOf()).not.toBe(before)
})

it('sends nothing when Android starts Grabmux behind other apps', async () => {
  start(test)
  Object.assign(AppState, { currentState: 'background' })
  await open()
  expect(events()).toEqual([])
  Object.assign(AppState, { currentState: 'active' })
})

it('never comes back after a no', async () => {
  await grabmux.answerUsage({ isYes: false })
  start(test)
  await open()
  await comeBack()
  expect(question()).toBeNull()
  await grabmux.noteUsage({ step: 'choices' })
  expect(sent).toEqual([])
})
