import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Mp3Level } from '@shared/quality'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { downloadVideo, type DownloadRequest } from '@shared/backend/video/download-video'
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

function request(name: string, level: Mp3Level, change?: Partial<DownloadRequest>) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  return {
    programs: local.programs,
    infoJson: local.infoJson,
    video,
    saveFolder,
    settings: downloadSettings({ kind: 'audio', format: 'mp3', level }, [180]),
    ...change,
  }
}

const soundOf = (file: string) => {
  const show = ['-show_entries', 'stream=codec_name,bit_rate', '-of', 'csv=p=0']
  return execFileSync(ffprobe, ['-v', 'error', ...show, file])
    .toString()
    .trim()
}

describe('saving the sound as MP3', () => {
  it.each([
    ['high', 'mp3,320000'],
    ['normal', 'mp3,192000'],
    ['small', 'mp3,128000'],
  ] as const)('works for %s, and tells how far it is', async (level, sound) => {
    const reports: number[] = []
    const wanted = request(level, level, { onConverting: (done) => reports.push(done) })
    const result = await downloadVideo(wanted).result
    const file = join(wanted.saveFolder, 'Local clip [localvid_01].mp3')
    expect(result).toEqual({ status: 'saved', file, notes: [] })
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
    const wanted = request('stopped', 'high', {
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
    const wanted = request('failed', 'high')
    // FFmpeg refuses this, like it would refuse a sound that it cannot convert.
    const settings = { ...wanted.settings, mp3Kbps: -1 }
    const result = await downloadVideo({ ...wanted, settings }).result
    const file = join(wanted.saveFolder, 'Local clip [localvid_01].webm')
    expect(result).toEqual({ status: 'saved', file, notes: ['original-sound'] })
    expect(readdirSync(wanted.saveFolder)).toEqual(['Local clip [localvid_01].webm'])
    expect(soundOf(file)).toMatch(/^opus/)
  })
})
