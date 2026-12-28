import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { Backend } from '@shared/backend/backend'
import { openDatabase } from '../../src/main/database/open-database'
import { SettingsStore } from '@shared/backend/database/settings'
import { UnfinishedStore } from '@shared/backend/database/unfinished'
import { QueueStore } from '@shared/backend/queue/queue-store'
import { mergeStreams } from '@shared/backend/downloads/merge-streams'
import type { DownloadEvent } from '../../../shared/src/api'
import type { QualityChoice } from '../../../shared/src/facts/video/quality'
import { testOptions } from './backend-options'
import { ffprobe, serveLocalVideo, type LocalVideo } from './local-video'

let root: string
let local: LocalVideo
const backends: Backend[] = []

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-sounds-'))
  local = await serveLocalVideo(join(root, 'server'), (info) => {
    const formats = info['formats'] as { format_id: string; vcodec: string }[]
    const pictures = formats.filter(({ vcodec }) => vcodec !== 'none')
    const sounds = formats.filter(({ vcodec }) => vcodec === 'none')
    const inLanguage = (language: string, format_note: string, language_preference: number) =>
      sounds.map((format) => ({
        ...format,
        ...{ language, format_note, language_preference },
        format_id: `${format.format_id}-${language}`,
      }))
    info['formats'] = [
      ...pictures,
      ...inLanguage('de', 'German dubbed-auto, medium', -1),
      ...inLanguage('fr', 'French, medium', -1),
      ...inLanguage('en', 'English original (default), medium', 10),
    ]
  })
})
afterAll(async () => {
  await Promise.all(backends.map((backend) => backend.stopEverything()))
  local.server.close()
  local.server.closeAllConnections()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

/** Saves the video and answers with the language and name of each sound in the file. */
async function save(name: string, quality: QualityChoice) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  const database = openDatabase(':memory:')
  const settings = new SettingsStore(database, saveFolder)
  // The languages have to be written also when nothing else is.
  settings.set({ fileDetails: false })
  const events: DownloadEvent[] = []
  const backend = new Backend({
    ...testOptions,
    programs: () => Promise.resolve(local.programs),
    settings,
    queue: new QueueStore(database),
    unfinished: new UnfinishedStore(database),
    logFolder: join(root, 'logs'),
    retrySleep: '0.1',
    send: (event) => events.push(event),
  })
  backends.push(backend)
  await backend['video:details']({ text: 'https://youtu.be/localvid_01' })
  const reply = await backend['download:start']({ videoId: 'localvid_01', quality })
  if (!reply.ok) throw new Error(reply.message)
  const event = await vi.waitFor(
    () => {
      const last = events.findLast((event) => event.type !== 'progress')
      if (last?.type !== 'finished') throw new Error(JSON.stringify(last))
      return last
    },
    { timeout: 90_000, interval: 50 },
  )
  const [file = ''] = readdirSync(saveFolder)
  // The local server does not say how large its files are.
  const warnings = reply.warnings.filter((text) => !text.startsWith('The size'))
  return { warnings, notes: event.notes, file, sounds: soundsIn(join(saveFolder, file)) }
}

function soundsIn(file: string): string[] {
  const args = ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file]
  const { streams, format } = JSON.parse(execFileSync(ffprobe, args).toString()) as {
    streams: {
      codec_type: string
      disposition: { default: number }
      tags?: Record<string, string>
    }[]
    format: { tags?: Record<string, string> }
  }
  return streams
    .filter(({ codec_type }) => codec_type === 'audio')
    .map(({ tags = {}, disposition }) =>
      [
        tags['language'] ?? format.tags?.['language'],
        tags['title'] ?? tags['name'] ?? '',
        disposition.default ? 'first' : '',
      ].join('|'),
    )
}

describe.concurrent('the language of the sound', () => {
  it('is the original without a choice, and the file names it', async () => {
    const { sounds, warnings } = await save('usual', { kind: 'best', container: 'mkv' })
    expect(sounds).toEqual(['eng|English (original)|first'])
    expect(warnings).toEqual([])
  })

  it('can be another one', async () => {
    const { sounds } = await save('german', { kind: 'best', container: 'mkv', sounds: ['de'] })
    expect(sounds).toEqual(['deu|German (dubbed by machine)|first'])
  })

  it.each(['mkv', 'mp4'] as const)('can be several in one %s file', async (container) => {
    const { sounds, file } = await save(`several-${container}`, {
      ...{ kind: 'best', container },
      sounds: ['fr', 'en', 'de'],
    })
    expect(file).toMatch(new RegExp(`\\.${container}$`))
    expect(sounds.map((sound) => sound.split('|')[0])).toEqual(['fra', 'eng', 'deu'])
    expect(sounds.map((sound) => sound.split('|')[2])).toEqual(['first', '', ''])
  })

  it('can be chosen for a file that plays anywhere', async () => {
    const { sounds } = await save('compatible', { kind: 'compatible', sounds: ['de', 'en'] })
    expect(sounds.map((sound) => sound.split('|')[0])).toEqual(['deu', 'eng'])
  })

  it.each(['m4a', 'mp3'] as const)('is written into a file with only sound, %s', async (format) => {
    const { sounds, file } = await save(`only-${format}`, { kind: 'audio', format, sounds: ['de'] })
    expect(file).toMatch(new RegExp(`\\.${format}$`))
    expect(sounds.map((sound) => sound.split('|')[0])).toEqual(['deu'])
  })

  it('is the usual one if the video does not have the wanted one', async () => {
    const saved = await save('missing', { kind: 'best', container: 'mkv', sounds: ['ja'] })
    expect(saved.sounds).toEqual(['eng|English (original)|first'])
    expect(saved.notes).toEqual(['other-language'])
    expect(saved.warnings).toEqual([
      'This video has no Japanese sound. Grabmux will save it with its usual sound.',
    ])
  })

  it('stays in its order when the streams are joined again', async () => {
    const workFolder = join(root, 'again')
    mkdirSync(workFolder)
    const from = join(root, 'server')
    copyFileSync(join(from, 'h264.mp4'), join(workFolder, 'video.f134.mp4'))
    copyFileSync(join(from, 'aac.m4a'), join(workFolder, 'video.f140-de.m4a'))
    copyFileSync(join(from, 'opus.webm'), join(workFolder, 'video.f251-en.webm'))
    const plan = ['134', '251-en', '140-de'].map((id) => ({ id, bytes: null, version: null }))
    writeFileSync(join(workFolder, 'streams.json'), JSON.stringify(plan))
    const { result } = await mergeStreams({
      programs: local.programs,
      settings: { args: [], container: 'mkv', expects: { video: true, audio: true } },
      workFolder,
    })
    expect((await result).code).toBe(0)
    const args = ['-v', 'error', '-show_entries', 'stream=codec_name', '-of', 'csv=p=0']
    const codecs = execFileSync(ffprobe, [...args, join(workFolder, 'video.mkv')]).toString()
    expect(codecs.trim().split(/\s+/)).toEqual(['h264', 'opus', 'aac'])
  })
})
