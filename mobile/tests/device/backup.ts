import type { Programs } from '@shared/backend/engines/programs'
import { HistoryStore } from '@shared/backend/database/history'
import { SettingsStore } from '@shared/backend/database/settings'
import { writeBackup } from '@shared/backend/settings/backup-file'
import { BackupWork } from '@shared/backend/settings/backup-work'
import engine from '../../modules/grabmux-engine'
import native from '../../modules/grabmux-engine/backup'
import { EngineStore } from '../../src/backend/engine-store'
import { openDatabase } from '../../src/backend/open-database'
import { sourceOf } from '../../src/backend/picked-backup'
import { addressesOf, DOWNLOADS, placeOf, savedFile, savedSizes } from '../../src/platform/saving'
import { check, same, test, until } from './harness'
import { saveClip } from './save-clip'

// The copy itself is tested in desktop/tests/unit/settings/backup.test.ts and tests/unit/settings/backup.test.ts.
test('finds the files of a copy that this installation saved in Downloads', async () => {
  const { event } = await saveClip({ kind: 'best', container: 'mp4' })
  const name = placeOf(event.file, DOWNLOADS)
  const files = await addressesOf([name, 'nobody.mp4'], DOWNLOADS)
  same(files[0], event.file, 'The place of the file')
  same(await savedSizes(files), [event.bytes, null], 'The sizes')
  same(
    (await engine.ownDownloads()).some((one) => one.name === name),
    true,
    'The list',
  )
})

const refusal = (work: Promise<unknown>) =>
  work.then(
    () => 'nothing',
    (error: Error) => error.message,
  )

// Google Drive itself is played by an app of its own in scripts/emulator/drive-tests.mjs.
test('reads the files of other apps for a backup, and never its own', async () => {
  const { event } = await saveClip({ kind: 'best', container: 'mp4' })
  const { address, name } = savedFile(event.file)
  const missing = address.replace(/\d+$/, '999999')
  same(
    await native.describe([address, missing]),
    [
      { name, bytes: event.bytes },
      { name: null, bytes: null },
    ],
    'What is known about them',
  )
  const to = `${engine.folders().cache}/taken-${Date.now()}.mp4`
  await native.take(address, to)
  same(engine.sizeNow(to), event.bytes, 'The size of the copy')
  await engine.remove(to)
  check((await refusal(native.take(missing, to))) !== 'nothing', 'A file that is gone was copied')
  // Nothing is copied now.
  await native.stop()

  const list = await native.writeList('Grabmux backup test.json', '{}')
  check(/^content:\/\/.+\.backup\/lists\/Grabmux%20backup%20test\.json$/.test(list), list)
  const own = 'Only files of other apps can be opened'
  // With the number of a user before the name, Android opens the same file.
  const other = list.replace('//', '//0@')
  for (const work of [
    ...[native.describe([list]), native.take(list, to), engine.readShared(list, 9)],
    ...[native.describe([other]), native.take(other, to)],
  ]) {
    const message = await refusal(work)
    check(message.includes(own), message)
  }
})

test('brings a video back from files that were chosen, and doubles nothing', async () => {
  const { client, event, saved } = await saveClip({ kind: 'best', container: 'mp4' })
  const { address, name } = savedFile(event.file)
  const { cache, files } = engine.folders()
  // As they lie in the other app. A file of the same name in Downloads would count as here already, so it has the name
  // that Google Drive gives to a second one.
  const [copy, text] = [`${cache}/${name}`, `${cache}/list-${Date.now()}.json`]
  await native.take(address, copy)
  const second = name.replace('.mp4', ' (1).mp4')
  const video = await engine.saveVideo(copy, null, 'Backup test', second, 'video/mp4')
  const { videoId, title, quality, finishedAt, durationSeconds } = saved
  const entry = { videoId, title, quality, finishedAt, durationSeconds }
  await engine.writeText(
    text,
    await writeBackup({
      ...{ madeAt: Date.now(), system: 'Android', settings: await client.getSettings() },
      ...{ remembered: [], collections: [], endedHints: [], texts: [], descriptions: [] },
      history: [{ ...entry, place: name, bytes: event.bytes }],
    }),
    false,
  )
  const listName = `Grabmux backup ${Date.now()}.json`
  const list = await engine.saveVideo(text, null, 'Backup test', listName, 'application/json')
  same(await client.deleteSavedFiles({ ids: [saved.id] }), [], 'The problem')

  const database = openDatabase(`restore-${Date.now()}.db`, files)
  const history = new HistoryStore(database)
  const work = new BackupWork({
    ...{ history, settings: new SettingsStore(database, DOWNLOADS), ownFolders: [] },
    programs: (): Promise<Programs> => new EngineStore().prepare(),
    backup: {
      pickSource: () => sourceOf([list.uri, video.uri]),
      keepAwake: () => undefined,
    },
  })
  const restore = async () => {
    const reply = await work.openRestore({ more: false })
    work.startRestore()
    await until(() => !/looking|copying/.test(work.state().step), 'The restore')
    return reply
  }
  const first = await restore()
  check(first.status === 'ok' && first.ready === 1, JSON.stringify(first))
  const { step, copied } = work.state()
  same({ step, copied }, { step: 'done', copied: 1 }, 'The end')
  const [back] = history.list()
  same(await savedSizes([back!.file]), [event.bytes], 'The size')
  same(savedFile(back!.file).name, name, 'The name')
  const again = await restore()
  check(again.status === 'ok' && again.here === 1, JSON.stringify(again))
  same(history.count, 1, 'The number of entries')
  for (const uri of [list.uri, video.uri, savedFile(back!.file).address]) await engine.takeBack(uri)
})
