import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, expect, it } from 'vitest'
import { Backend } from '@shared/backend/backend'
import { SettingsStore } from '@shared/backend/database/settings'
import { QueueStore } from '@shared/backend/queue/queue-store'
import type { Preset } from '@shared/facts/video/preset'
import { openDatabase } from '../../src/main/database/open-database'
import { testOptions } from './backend-options'

// Nothing is read or downloaded here, the videos only wait.
const root = mkdtempSync(join(tmpdir(), 'grabmux-presets-'))
afterAll(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))

const german = { languages: ['de'], embed: false, format: 'srt' } as const
const lessons: Preset = {
  ...{ id: 'own', name: 'Lessons' },
  quality: { kind: 'resolution', resolution: 720, split: {} },
  subtitles: { ...german, languages: ['de'] },
}
const music: Preset = { id: 'music', name: 'Music', quality: { kind: 'audio', format: 'mp3' } }

async function createBackend() {
  const database = openDatabase(':memory:')
  const settings = new SettingsStore(database, root)
  const queue = new QueueStore(database)
  const backend = new Backend({
    ...testOptions,
    ...{ settings, queue, logFolder: root },
    programs: () => Promise.reject(new Error('Not used in this test')),
    send: () => undefined,
  })
  await backend['settings:set']({ presets: [lessons, music], subtitleLanguages: ['en'] })
  /** What waits, as quality and languages. */
  const waiting = async () =>
    (await backend['queue:get']()).items.map(({ quality, subtitles }) => [
      quality,
      subtitles?.languages,
    ])
  return { backend, waiting }
}
const link = (id: string) => `https://youtu.be/${id}`
const usual = [{ kind: 'best', container: 'mp4' }, ['en']]
const ofLessons = [{ kind: 'resolution', resolution: 720, container: 'mp4', split: {} }, ['de']]
const ofMusic = [{ kind: 'audio', format: 'mp3' }, ['en']]

it('adds links with a preset, and with the default one if none was chosen', async () => {
  const { backend, waiting } = await createBackend()
  await backend['queue:add-links']({ links: [link('kites_00001')] })
  await backend['queue:add-links']({ links: [link('kites_00002')], preset: 'own' })
  // It was deleted in the meantime.
  await backend['queue:add-links']({ links: [link('kites_00003')], preset: 'gone' })
  await backend['settings:set']({ defaultPreset: 'music' })
  await backend['queue:add-links']({ links: [link('kites_00004')] })
  expect(await waiting()).toEqual([usual, ofLessons, usual, ofMusic])
})

it('replaces the choices of all waiting videos, and otherwise only their quality', async () => {
  const { backend, waiting } = await createBackend()
  await backend['queue:add-links']({ links: [link('kites_00001')], preset: 'own' })
  await backend['queue:add-links']({ links: [link('kites_00002')] })
  const best = { kind: 'best', container: 'mkv' } as const
  await backend['queue:change']({ id: null, quality: best })
  expect(await waiting()).toEqual([
    [{ ...best, split: {} }, ['de']],
    [best, ['en']],
  ])
  await backend['queue:change']({ id: null, quality: best, replacesAll: true })
  expect(await waiting()).toEqual([
    [best, undefined],
    [best, undefined],
  ])
})

it('uses the subtitles of a preset for a list', async () => {
  const { backend, waiting } = await createBackend()
  const list = {
    name: 'Kites',
    isNumbered: false,
    start: false,
    quality: { kind: 'best' },
  } as const
  const video = (id: string) => ({ id, title: id, place: 1 })
  const add = (id: string, more: object) =>
    backend['queue:add-list']({ ...list, videos: [video(id)], ...more })
  await add('kites_00001', { subtitles: { ...german, languages: ['de'] } })
  await add('kites_00002', { subtitles: null })
  await add('kites_00003', {})
  expect((await waiting()).map(([, languages]) => languages)).toEqual([['de'], undefined, ['en']])
})
