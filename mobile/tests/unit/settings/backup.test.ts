import type { HistoryList } from '@shared/api'
import { phone } from '../../native/engine'
import { startBackend } from '../../../src/backend/start-backend'
import { writeBackup } from '@shared/backend/settings/backup-file'

let count = 0
const start = () =>
  startBackend({ version: '1.0.0', isRelease: true, databaseName: `backup-${count++}.db` }).client

const best = { kind: 'best' } as const
/** From a PC, where the video was in a folder of its site. */
const fromWindows = async () => {
  const settings = { ...(await start().getSettings()), saveFolder: 'D:\\Videos', idInName: false }
  const entry = { quality: best, finishedAt: 1e12, durationSeconds: 60 }
  return writeBackup({
    ...{ madeAt: 1e12, system: 'Windows', settings, remembered: [], collections: ['Study'] },
    endedHints: [],
    texts: [],
    descriptions: [],
    history: [
      { ...entry, videoId: 'kites_00001', title: 'Kites', place: 'YouTube/Kites.mp4' },
      {
        ...entry,
        videoId: 'boats_00001',
        title: 'Boats',
        place: 'Boats.mp4',
        collections: ['Study'],
      },
    ],
  })
}
const byTitle = (items: HistoryList, title: string) => items.find((one) => one.title === title)

it('adds the copy of a PC, and makes one that knows as much', async () => {
  const text = await fromWindows()
  expect(text).not.toContain('D:')
  phone.picks = [text]
  const client = start()
  expect(await client.openBackup()).toMatchObject({
    ...{ status: 'ok', system: 'Windows', videos: 2, known: 0, settings: { idInName: false } },
  })
  expect(await client.addBackupVideos()).toEqual({ added: 2, missing: 2, texts: 0 })
  const items = await client.getHistory()
  expect(byTitle(items, 'Kites')).toMatchObject({ bytes: null, finishedAt: 1e12 })

  await client.saveBackup({ withTexts: false })
  const { name, text: own } = phone.texts.at(-1)!
  expect(name).toMatch(/^Grabmux copy \d{4}-\d\d-\d\d\.json$/)
  const { content } = JSON.parse(own) as {
    content: { system: string; history: { place: string }[] }
  }
  expect(content.system).toBe('Android')
  expect(content.history.map(({ place }) => place).sort()).toEqual([
    'Boats.mp4',
    'YouTube/Kites.mp4',
  ])
  phone.picks = [own]
  expect(await start().openBackup()).toMatchObject({ status: 'ok', system: 'Android', videos: 2 })
})

it('refuses a damaged copy, and does nothing when the user goes back', async () => {
  const client = start()
  phone.picks = [(await fromWindows()).slice(0, -9), null]
  expect(await client.openBackup()).toMatchObject({ status: 'refused' })
  expect(await client.openBackup()).toEqual({ status: 'closed' })
  expect(await client.getHistory()).toEqual([])
})
