import type { HistoryList, Video } from '@shared/api'
import { WHOLE_HISTORY } from '@shared/ui/saved/history-view'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as fs from 'node:fs'
import { join } from 'node:path'
import engine, { phone, savedPath } from '../../native/engine'
import { filesBeside, renameFile, savedName } from '@/platform/saving'

const renameSaved = jest.fn(() => Promise.resolve<string | null>(null))
let items: HistoryList = []
Object.assign(globalThis, {
  grabmux: {
    onDownloadEvent: () => () => undefined,
    onQueueChange: () => () => undefined,
    onSending: () => () => undefined,
    onSettingsChange: () => () => undefined,
    getPicture: () => Promise.resolve(null),
    getCollections: () => Promise.resolve([]),
    getHistory: () => Promise.resolve(items),
    getFailed: () => Promise.resolve([]),
    getRemembered: () => Promise.resolve([]),
    fileNameOf: ({ name }: { name: string }) => Promise.resolve(`${name.replace(':', '')} [id]`),
    renameSaved,
  },
})
// The stores listen to it as soon as they are loaded.
const { useHistoryStore } = jest.requireActual<typeof import('@shared/ui/saved/history-store')>(
  '@shared/ui/saved/history-store',
)
const { useVideoStore } = jest.requireActual<typeof import('@shared/ui/video/video-store')>(
  '@shared/ui/video/video-store',
)
const { chosenIn } = jest.requireActual<typeof import('@shared/ui/video/choices')>(
  '@shared/ui/video/choices',
)
const { NameForm } = jest.requireActual<typeof import('@/features/files/name-form')>(
  '@/features/files/name-form',
)
const { Saved } =
  jest.requireActual<typeof import('@/features/saved/saved')>('@/features/saved/saved')

const video: Video = {
  ...{ id: 'kites_00001', title: 'Red kites', channel: 'Kite Club', durationSeconds: 100 },
  ...{ thumbnailUrl: null, hasPicture: true, qualities: [], compatible: null },
  ...{ isPartlyProtected: false, heldBack: null, chapters: [], subtitles: [] },
  ...{ audio: { estimatedBytes: 5 }, audioM4a: null },
}
const Form = () => <NameForm video={video} choices={useVideoStore()} />
const chosen = () => chosenIn(useVideoStore.getState(), video).quality
const field = () => screen.getByLabelText('Name')

it('gives a video another name before it is saved, and shows the one of the file', async () => {
  await render(<Form />)
  expect(field()).toHaveDisplayValue('Red kites')
  expect(screen.queryByRole('button', { name: 'Undo changes' })).toBeNull()
  await fireEvent.changeText(field(), 'Our trip: day 1')
  expect(await screen.findByText('Name of the file: Our trip day 1 [id]')).toBeOnTheScreen()
  expect(chosen()).toMatchObject({ kind: 'best', name: 'Our trip: day 1' })
  // An empty field stands for the title of the site.
  await fireEvent.changeText(field(), '  ')
  expect(chosen()).not.toHaveProperty('name')
  await fireEvent.press(screen.getByRole('button', { name: 'Undo changes' }))
  expect(field()).toHaveDisplayValue('Red kites')
  expect(chosen()).not.toHaveProperty('name')
})

const saved = (title: string, siteTitle?: string): HistoryList[number] => ({
  ...{ id: 1, videoId: 'kites_00001', title, siteTitle, quality: { kind: 'best' } },
  ...{ file: 'content://1#1.mp4', finishedAt: 1000, durationSeconds: 60, bytes: 5 },
})

it('gives a saved video another name, and says why it cannot', async () => {
  items = [saved('Red kites')]
  useHistoryStore.setState({ items, view: WHOLE_HISTORY })
  await render(<Saved onPaste={() => undefined} />)
  const ask = async (title: string) => {
    await fireEvent.press(screen.getByRole('button', { name: `More: ${title}` }))
    await fireEvent.press(screen.getByRole('button', { name: `Change name: ${title}` }))
  }
  await ask('Red kites')
  renameSaved.mockResolvedValueOnce('The file was moved, renamed or deleted.')
  await fireEvent.changeText(field(), 'Our trip')
  await fireEvent.press(screen.getByRole('button', { name: 'Change name' }))
  expect(await screen.findByText('The file was moved, renamed or deleted.')).toBeOnTheScreen()

  items = [saved('Our trip', 'Red kites')]
  await fireEvent.press(screen.getByRole('button', { name: 'Change name' }))
  await screen.findByLabelText('Watch: Our trip')
  expect(renameSaved).toHaveBeenLastCalledWith({ id: 1, name: 'Our trip' })
  expect(screen.queryByLabelText('Name')).toBeNull()
  await ask('Our trip')
  expect(screen.getByText('On the site it is called: Red kites')).toBeOnTheScreen()
})

it('changes the name of a file in Downloads, and knows those beside it', async () => {
  const source = join(phone.downloads, 'source.txt')
  fs.mkdirSync(phone.downloads, { recursive: true })
  fs.writeFileSync(source, 'kites')
  const save = async (name: string) => {
    const { uri, name: given } = await engine.saveVideo(source, null, null, name)
    return `${uri}#${given}`
  }
  const video = await save('Red kites.mp4')
  const text = await save('Red kites.en.srt')
  await save('Other.mp4')
  // In an address, a space is written in another way.
  expect(await filesBeside(video)).toEqual([
    { file: text.replace(' ', '%20'), name: 'Red kites.en.srt' },
  ])
  const answer = await renameFile(video, Date.now(), 'Our trip')
  if (typeof answer === 'string') throw new Error(answer)
  expect(savedName(answer.file)).toBe('Our trip')
  expect(fs.existsSync(join(phone.downloads, 'Grabmux', 'Our trip.mp4'))).toBe(true)
  fs.rmSync(savedPath(answer.file.split('#')[0]!)!)
  expect(await renameFile(answer.file, Date.now(), 'Kites')).toBe('missing')
})
