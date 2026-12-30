import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { QualityChoice } from '@shared/facts/video/quality'
import type { Mp3Level } from '@shared/facts/files/sound-format'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { downloadVideo, type DownloadRequest } from '@shared/backend/downloads/download-video'
import { ffprobe, makeMedia, serveLocalVideo, type LocalVideo } from './local-video'

const video = { id: 'localvid_01', title: 'Local: clip', durationSeconds: 3 }
const LONG_SECONDS = 60 * 60
let root: string
let local: LocalVideo
let long: LocalVideo

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-convert-'))
  local = await serveLocalVideo(join(root, 'server'))
  // Long enough that converting it cannot be over before the test stops it.
  long = await serveLocalVideo(join(root, 'long'))
  const short = join(root, 'server', 'opus.webm')
  makeMedia(join(root, 'long', 'opus.webm'), [
    ...['-stream_loop', '-1', '-i', short],
    ...['-t', `${LONG_SECONDS}`, '-c', 'copy'],
  ])
})
afterAll(() => {
  local.server.close()
  long.server.close()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

const mp3 = (level: Mp3Level): QualityChoice => ({ kind: 'audio', format: 'mp3', level })

function request(name: string, quality: QualityChoice, change?: Partial<DownloadRequest>) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  return {
    programs: local.programs,
    infoJson: local.infoJson,
    video,
    saveFolder,
    settings: downloadSettings(quality, [180]),
    ...change,
  }
}

const soundOf = (file: string) => {
  const show = ['-show_entries', 'stream=codec_name,bit_rate', '-of', 'csv=p=0']
  return execFileSync(ffprobe, ['-v', 'error', ...show, file])
    .toString()
    .trim()
}

const tagsOf = (file: string) =>
  execFileSync(ffprobe, [
    ...['-v', 'error', '-show_entries', 'format_tags:stream_tags', '-of', 'csv=p=0', file],
  ]).toString()

/** The sound itself, whatever file it is in. */
const packetsOf = (file: string) =>
  execFileSync(ffprobe, [
    ...['-v', 'error', '-show_packets', '-show_data_hash', 'md5'],
    ...['-show_entries', 'packet=data_hash', '-of', 'csv=p=0', file],
  ])
    .toString()
    // How much of the last packet is played is rounded in another way in each kind of file.
    .replace(/,.*$/gm, '')

describe('saving the sound as MP3', () => {
  it.each([
    ['high', 'mp3,320000'],
    ['normal', 'mp3,192000'],
    ['small', 'mp3,128000'],
  ] as const)('works for %s, and tells how far it is', async (level, sound) => {
    const reports: number[] = []
    const wanted = request(level, mp3(level), { onConverting: (done) => reports.push(done) })
    const result = await downloadVideo(wanted).result
    const file = join(wanted.saveFolder, 'Local clip [localvid_01].mp3')
    expect(result).toEqual({ status: 'saved', file, cuts: [null], notes: [] })
    expect(soundOf(file)).toBe(sound)
    // The original is gone, and so is the folder for the work.
    expect(readdirSync(wanted.saveFolder)).toEqual(['Local clip [localvid_01].mp3'])
    expect(reports[0]).toBe(0)
    expect(reports.length).toBeGreaterThan(1)
    expect(Math.max(...reports)).toBeLessThanOrEqual(1)
  })

  it('stops within two seconds and leaves no converted file', async () => {
    let begun = () => {}
    const converting = new Promise<void>((done) => (begun = done))
    const wanted = request('stopped', mp3('high'), {
      programs: long.programs,
      infoJson: long.infoJson,
      video: { ...video, durationSeconds: LONG_SECONDS },
      onConverting: (done) => done > 0 && begun(),
    })
    const run = downloadVideo(wanted)
    await Promise.race([converting, run.result.then((early) => expect(early).toBeUndefined())])
    const start = Date.now()
    await run.stop()
    const result = await run.result
    expect(Date.now() - start).toBeLessThan(2000)
    if (result.status !== 'stopped') throw new Error(JSON.stringify(result))
    expect(readdirSync(result.workFolder)).not.toContain('converted.mp3')
    expect(readdirSync(wanted.saveFolder).filter((name) => name.endsWith('.mp3'))).toEqual([])
  })

  it('saves the original sound when it cannot be converted', async () => {
    const wanted = request('failed', mp3('high'))
    // FFmpeg refuses this, like it would refuse a sound that it cannot convert.
    const settings = { ...wanted.settings, makes: { format: 'mp3' as const, kbps: -1 } }
    const result = await downloadVideo({ ...wanted, settings }).result
    const file = join(wanted.saveFolder, 'Local clip [localvid_01].webm')
    expect(result).toEqual({ status: 'saved', file, cuts: [null], notes: ['original-sound'] })
    expect(readdirSync(wanted.saveFolder)).toEqual(['Local clip [localvid_01].webm'])
    expect(soundOf(file)).toMatch(/^opus/)
  })
})

describe('saving the sound in another format', () => {
  it.each([
    ['opus', 'opus', /^opus/],
    ['aac', 'm4a', /^aac/],
    ['flac', 'flac', /^flac/],
    ['wav', 'wav', /^pcm_s16le/],
  ] as const)('makes %s', async (format, ending, sound) => {
    const fileDetails = { title: 'A song', channel: 'A band', publishedOn: null, link: 'x' }
    const wanted = request(format, { kind: 'audio', format }, { fileDetails })
    const result = await downloadVideo(wanted).result
    const file = join(wanted.saveFolder, `Local clip [localvid_01].${ending}`)
    expect(result).toEqual({ status: 'saved', file, cuts: [null], notes: [] })
    expect(soundOf(file)).toMatch(sound)
    expect(tagsOf(file)).toContain('A song')
    expect(readdirSync(wanted.saveFolder)).toEqual([`Local clip [localvid_01].${ending}`])
  })

  it.each([
    ['opus', 'webm'],
    ['aac', 'm4a'],
  ] as const)('keeps %s as the site sends it', async (format, ending) => {
    const wanted = request(`own-${format}`, { kind: 'audio', format })
    const result = await downloadVideo(wanted).result
    if (result.status !== 'saved') throw new Error(JSON.stringify(result))
    const same = request(`source-${format}`, {
      kind: 'audio',
      ...(format === 'aac' && { format: 'm4a' }),
    })
    const source = await downloadVideo(same).result
    if (source.status !== 'saved') throw new Error(JSON.stringify(source))
    expect(source.file).toMatch(new RegExp(`${ending}$`))
    expect(packetsOf(result.file)).toBe(packetsOf(source.file))
  })
})
