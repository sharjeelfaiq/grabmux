import { HistoryStore } from '@shared/backend/database/history'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import type { ComponentType } from 'react'
import { StyleSheet, type ViewStyle } from 'react-native'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { startBackend } from '@/backend/start-backend'
import { openDatabase } from '@/backend/open-database'
import { useMotionStore } from '@/ui/motion'
import engine, { phone } from '../../native/engine'
import { player } from '../../native/listening'

// The real screen and storage. Only the player of the phone is played by tests/native/listening.ts.
const DATABASE = 'listening.db'
const addresses = new Map<string, string>()

let App: ComponentType
let history: HistoryStore
let tellBySound: (sound: 'saved') => void

beforeAll(async () => {
  globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
  history = new HistoryStore(openDatabase(DATABASE, engine.folders().files))
  const add = async (title: string, durationSeconds: number, kind: 'audio' | 'best') => {
    const ending = kind === 'audio' ? 'm4a' : 'mp4'
    const made = join(phone.root, title)
    writeFileSync(made, 'sound')
    const { uri } = await engine.saveVideo(made, null, null, `${title}.${ending}`)
    addresses.set(title, uri)
    history.add(
      { id: `${title}_00001`, title, durationSeconds },
      { kind },
      `${uri}#${title}.${ending}`,
    )
  }
  await add('Kites', 1200, 'best')
  await add('Song', 200, 'audio')
  await add('Rain', 200, 'audio')
  await add('Talk', 1200, 'audio')
  globalThis.grabmux = startBackend({
    ...{ version: '1.0.0', isRelease: false, databaseName: DATABASE },
  }).client
  await grabmux.setSettings({ noticeRead: true })
  App = jest.requireActual<typeof import('@/app')>('@/app').App
  tellBySound = jest.requireActual<typeof import('@/features/listen/play-sound')>(
    '@/features/listen/play-sound',
  ).tellBySound
})

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const press = (name: string | RegExp) => act(async () => void (await fireEvent.press(button(name))))
const choose = (name: string) =>
  act(async () => void (await fireEvent.press(screen.getByRole('radio', { name }))))
const list = (name: string) => screen.getByRole('combobox', { name: new RegExp(`^${name}: `) })
const chooseIn = async (name: string, choice: string) => {
  await act(async () => void (await fireEvent.press(list(name))))
  await choose(choice)
}
const line = () => screen.getByLabelText('Listening')
const hears = (title: string) => player.isPlaying && player.files[player.at]!.title === title
const titles = () => player.files.map(({ title }) => title)
const tell = (...news: Parameters<typeof player.tell>) => act(async () => player.tell(...news))
const start = async () => {
  await render(<App />)
  await waitFor(() => expect(button('Play: Talk')).toBeOnTheScreen())
}
const placeOf = (title: string) => history.list().find((one) => one.title === title)?.place

it('plays saved sound in the order of the page, with a line and a large view', async () => {
  await start()
  expect(button('Watch: Kites')).toBeOnTheScreen()
  await press('Play: Talk')
  expect(hears('Talk')).toBe(true)
  expect(titles()).toEqual(['Talk', 'Rain', 'Song'])
  expect(player.files[0]!.address).toBe(addresses.get('Talk'))
  await press('Show player: Talk')
  expect(within(list('Order')).getByText('In order, 1 of 3')).toBeOnTheScreen()
  expect(button('The one before')).toBeDisabled()
  const heart = screen.getByRole('togglebutton', { name: 'Favourite' })
  for (const checked of [true, false]) {
    await act(async () => void (await fireEvent.press(heart)))
    await waitFor(() => expect(heart).toHaveProp('accessibilityState', { checked }))
    expect(hears('Talk')).toBe(true)
  }

  await tell({ seconds: 100 })
  await press('Forward 15 seconds')
  expect(player.seconds).toBe(115)
  await press('Back 15 seconds')
  expect(player.seconds).toBe(100)
  await choose('1.5x')
  expect(player.speed).toBe(1.5)
  await chooseIn('Stop playing', '30 min')
  expect(player.sleep).toBe(30)
  await tell({ isPlaying: false }, { isAsleep: true })
  expect(list('Stop playing')).toHaveProp('accessibilityLabel', 'Stop playing: Off')
  await chooseIn('Order', 'Shuffle')
  expect(titles()[0]).toBe('Talk')
  expect(titles().sort()).toEqual(['Rain', 'Song', 'Talk'])
  await chooseIn('Order', 'In order')
  expect(titles()).toEqual(['Talk', 'Rain', 'Song'])
  await press('Close')
  await act(async () => {
    fireEvent.press(within(line()).getByRole('button', { name: 'Stop listening' }))
  })
  expect(player.files).toEqual([])
  expect(screen.queryByLabelText('Listening')).toBeNull()
})

it('says with its shape whether it plays, and shows the place on the line', async () => {
  await start()
  await press('Play: Talk')
  await tell({ seconds: 50 }, { all: 200 })
  const place = screen.getByTestId('place-in-sound', { includeHiddenElements: true })
  expect(place.children[0]).toHaveStyle({ width: '25%' })
  // Without motion each shape is there at once.
  useMotionStore.setState({ hasMotion: false })
  await press('Show player: Talk')
  const [play] = screen.getAllByRole('button', { name: 'Pause' }).slice(-1)
  const shape = () =>
    StyleSheet.flatten(
      (play!.children[0] as unknown as { props: { style: ViewStyle } }).props.style,
    )
  expect(shape()).toMatchObject({ width: 72, height: 72, borderRadius: 20 })
  await act(async () => void (await fireEvent.press(play!)))
  expect(player.isPlaying).toBe(false)
  expect(shape()).toMatchObject({ borderRadius: 36 })
  await press('Close')
})

it('follows what the phone does by itself, and remembers the place in a long recording', async () => {
  await start()
  await press('Play: Talk')
  await tell({ seconds: 400 })
  await waitFor(() => expect(placeOf('Talk')).toEqual({ index: 0, seconds: 400 }))
  // The lock screen has paused it.
  await tell({ seconds: 407, isPlaying: false })
  expect(within(line()).getByRole('button', { name: 'Play' })).toBeOnTheScreen()
  await waitFor(() => expect(placeOf('Talk')?.seconds).toBe(407))
  await tell({ at: 1, seconds: 0, isPlaying: true })
  expect(button('Show player: Rain')).toBeOnTheScreen()
  await tell({ seconds: 100 }, { all: 200 })
  expect(placeOf('Rain')).toBeUndefined()

  await press('Play: Talk')
  expect(player.seconds).toBe(407)
  // Heard to the end, so the next time begins at the beginning.
  await tell({ seconds: 1190 })
  await waitFor(() => expect(placeOf('Talk')).toBeUndefined())

  phone.sounds.length = 0
  tellBySound('saved')
  expect(phone.sounds).toEqual([])
  await act(async () => void player.send('onEnd'))
  expect(screen.queryByLabelText('Listening')).toBeNull()
  tellBySound('saved')
  expect(phone.sounds).toEqual(['saved'])
})

it('plays a video without its picture, alone, and leaves out what cannot be played', async () => {
  await start()
  await press('More: Kites')
  await press('Listen only: Kites')
  expect(titles()).toEqual(['Kites'])

  await press('Play: Talk')
  await tell({ at: 1 })
  await act(async () => void player.send('onBroken', { key: player.files[1]!.key }))
  await waitFor(() => expect(titles()).not.toContain('Rain'))
  expect(hears('Song')).toBe(true)
  await press('Show player: Song')
  expect(screen.getByText(/^Left out, because it .*: Rain$/)).toBeOnTheScreen()
})

it('uses the same version of the player as the videos', () => {
  const read = (file: string) => readFileSync(join(__dirname, '../../..', file), 'utf8')
  const ours = read('modules/grabmux-engine/android/build.gradle').match(/media3-[a-z]+:([\d.]+)"/g)
  const [, version] = /androidxMedia3Version = "([\d.]+)"/.exec(
    read('node_modules/expo-video/android/build.gradle'),
  )!
  expect(ours).toHaveLength(2)
  for (const one of ours!) expect(one).toContain(`:${version}"`)
})
