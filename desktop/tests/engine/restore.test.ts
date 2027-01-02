import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { HistoryStore } from '@shared/backend/database/history'
import { SettingsStore } from '@shared/backend/database/settings'
import { BackupWork } from '@shared/backend/settings/backup-work'
import { openDatabase } from '../../src/main/database/open-database'
import { folderSource, folderTarget } from '../../src/main/settings/backup-folder'
import { AUDIO_INPUT, makeMedia, programs, VIDEO_INPUT } from './local-video'

// The check of each file with the real FFprobe. The rest is in tests/unit/settings.
let root: string
beforeEach(() => (root = mkdtempSync(join(tmpdir(), 'grabmux-restore-'))))
afterEach(() => rmSync(root, { recursive: true, force: true, maxRetries: 5 }))

function device(name: string) {
  const videos = join(root, name)
  mkdirSync(videos)
  const database = openDatabase(':memory:')
  const history = new HistoryStore(database)
  const chosen = { folder: join(root, 'drive') }
  const work = new BackupWork({
    ...{ settings: new SettingsStore(database, videos), history, ownFolders: [] },
    programs: () => Promise.resolve(programs),
    backup: {
      pickSource: () => folderSource(chosen.folder),
      keepAwake: () => undefined,
      target: folderTarget(() => Promise.resolve(chosen.folder)),
    },
  })
  const ended = async () => {
    while (/looking|copying/.test(work.state().step))
      await new Promise((done) => setTimeout(done, 5))
    return work.state()
  }
  return { videos, history, work, ended }
}

it('brings back real videos and sound, and no web page or playlist with such a name', async () => {
  mkdirSync(join(root, 'drive'))
  const pc = device('old')
  const save = (name: string, make: (file: string) => void) => {
    const file = join(pc.videos, name)
    make(file)
    const video = { id: name.replace(/\W/g, '_'), title: name, durationSeconds: 3 }
    pc.history.add(video, { kind: 'best' }, file)
  }
  save('Kites.mp4', (file) => makeMedia(file, [...VIDEO_INPUT, '-c:v', 'libopenh264']))
  save('Song.m4a', (file) => makeMedia(file, [...AUDIO_INPUT, '-c:a', 'aac']))
  save('Page.mp4', (file) => writeFileSync(file, '<!DOCTYPE html><title>Kites</title>'))
  save('List.mp4', (file) => writeFileSync(file, '#EXTM3U\n#EXTINF:3,\nfile:///C:/Kites.mp4\n'))
  await pc.work.chooseFolder()
  pc.work.start()
  expect(await pc.ended()).toMatchObject({ step: 'done', copied: 4 })

  const fresh = device('new')
  expect(await fresh.work.openRestore({ more: false })).toMatchObject({ ready: 4 })
  fresh.work.startRestore()
  expect(await fresh.ended()).toMatchObject({ step: 'done', copied: 2, refused: 2 })
  expect(readdirSync(fresh.videos).sort()).toEqual(['Kites.mp4', 'Song.m4a'])
  expect(fresh.history.count).toBe(4)
})
