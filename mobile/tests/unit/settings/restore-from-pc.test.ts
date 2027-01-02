import { copyFileSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase } from '@/backend/open-database'
import { DOWNLOADS } from '@/platform/saving'
import { HistoryStore } from '@shared/backend/database/history'
import { SettingsStore } from '@shared/backend/database/settings'
import type { Programs } from '@shared/backend/engines/programs'
import type { BackupSource } from '@shared/backend/options'
import { writeBackup } from '@shared/backend/settings/backup-file'
import { BackupWork } from '@shared/backend/settings/backup-work'
import { savedPath } from '../../native/engine'
import { closeAll } from '../../native/sqlite'

afterEach(closeAll)

// Pictures, because their check needs no program.
const picture = (size: number) =>
  Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(size)])
const FILES: Record<string, number> = {
  'Instagram/Sky/Kites.jpg': 10,
  'Boats/One.jpg': 20,
  'Boats/Two.jpg': 30,
}

/** Where the phone has put a file, below its save folder. */
const placeOf = (file: string) => savedPath(file)!.replaceAll('\\', '/').split('/Grabmux/').at(-1)!

async function phoneWithBackup() {
  const database = openDatabase(':memory:', '')
  const settings = new SettingsStore(database, DOWNLOADS)
  const history = new HistoryStore(database)
  const entry = { quality: { kind: 'best' }, durationSeconds: null } as const
  const text = await writeBackup({
    ...{ madeAt: 1e12, system: 'Windows', settings: settings.get(), remembered: [] },
    ...{ collections: ['Study'], endedHints: [], texts: [], descriptions: [] },
    history: [
      {
        ...entry,
        ...{ videoId: 'boats_00001', title: 'Boats', finishedAt: 2e12, place: 'Boats/One.jpg' },
        files: [
          { title: 'One', place: 'Boats/One.jpg', bytes: 23 },
          { title: 'Two', place: 'Boats/Two.jpg', bytes: 33 },
        ],
      },
      {
        ...entry,
        ...{ videoId: 'kites_00001', title: 'Kites', finishedAt: 1e12, bytes: 13 },
        ...{ place: 'Instagram/Sky/Kites.jpg', collections: ['Study'], isFavourite: true },
      },
    ],
  })
  const folder = mkdtempSync(join(tmpdir(), 'grabmux-pc-backup-'))
  const names = ['Grabmux backup.json', ...Object.keys(FILES)]
  names.forEach((name, index) =>
    writeFileSync(join(folder, `${index}`), index === 0 ? text : picture(FILES[name]!)),
  )
  const source: BackupSource = {
    files: names.map((place) => ({ place, bytes: place in FILES ? FILES[place]! + 3 : 1000 })),
    readText: () => Promise.resolve(text),
    copy: (index, to) => Promise.resolve(copyFileSync(join(folder, `${index}`), to)),
    isThere: () => Promise.resolve(true),
  }
  const work = new BackupWork({
    ...{ settings, history, ownFolders: [] },
    programs: () => Promise.resolve({ ffprobe: { path: 'ffprobe' } } as Programs),
    backup: { pickSource: () => Promise.resolve(source), keepAwake: () => undefined },
  })
  const restore = async () => {
    const reply = await work.openRestore({ more: false })
    work.startRestore()
    while (/looking|copying/.test(work.state().step)) await new Promise((done) => setTimeout(done))
    return { reply, state: work.state() }
  }
  return { history, restore }
}

it('brings the backup of a PC to the phone, with the folders and a split video', async () => {
  const { history, restore } = await phoneWithBackup()
  const { reply, state } = await restore()
  expect(reply).toMatchObject({ status: 'ok', system: 'Windows', videos: 2, ready: 2, missing: 0 })
  expect(state).toMatchObject({ step: 'done', copied: 2, refused: 0, unread: 0, bytes: 69 })
  const [boats, kites] = history.list()
  expect(boats!.files!.map(({ title, file }) => [title, placeOf(file)])).toEqual([
    ['One', 'Boats/One.jpg'],
    ['Two', 'Boats/Two.jpg'],
  ])
  expect(placeOf(kites!.file)).toBe('Instagram/Sky/Kites.jpg')
  expect(kites!.collections).toHaveLength(2)
  for (const one of [boats, kites]) expect(one).toMatchObject({ isCopied: false, isBackedUp: true })

  expect((await restore()).state).toMatchObject({ step: 'done', copied: 0 })
  expect(history.count).toBe(2)
})
