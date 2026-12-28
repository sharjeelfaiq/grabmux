import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { downloadVideo } from '@shared/backend/downloads/download-video'
import { ffmpeg, ffprobe, serveLocalVideo, type LocalVideo } from './local-video'

const video = { id: 'localvid_01', title: 'Local: clip', durationSeconds: 3 }
let root: string
let local: LocalVideo

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-download-'))
  local = await serveLocalVideo(join(root, 'server'))
})
afterAll(() => {
  local.server.close()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

const folder = (name: string) => {
  mkdirSync(join(root, name))
  return join(root, name)
}

describe.concurrent('downloadVideo', () => {
  it('merges the best streams into one MKV and removes the temporary folder', async () => {
    // A percent sign and spaces must not confuse yt-dlp.
    const saveFolder = folder('100% best (ext)s')
    writeFileSync(join(saveFolder, 'Local clip [localvid_01].mkv'), 'already here')
    const settings = downloadSettings({ kind: 'best' }, [180])
    const result = await downloadVideo({
      programs: local.programs,
      infoJson: local.infoJson,
      video,
      saveFolder,
      settings,
    }).result
    expect(result).toMatchObject({
      status: 'saved',
      file: join(saveFolder, 'Local clip [localvid_01] (2).mkv'),
    })
    expect(readdirSync(saveFolder).sort()).toEqual([
      'Local clip [localvid_01] (2).mkv',
      'Local clip [localvid_01].mkv',
    ])
  })

  it('puts the best streams into an MP4 without converting them', async () => {
    const saveFolder = join(root, 'best mp4')
    mkdirSync(saveFolder)
    const result = await downloadVideo({
      programs: local.programs,
      infoJson: local.infoJson,
      video,
      saveFolder,
      settings: downloadSettings({ kind: 'best', container: 'mp4' }, [180]),
    }).result
    const file = join(saveFolder, 'Local clip [localvid_01].mp4')
    expect(result).toMatchObject({ status: 'saved', file })
    const args = ['-v', 'error', '-show_entries', 'stream=codec_name', '-of', 'csv=p=0', file]
    expect(execFileSync(ffprobe, args).toString().trim().split(/\s+/)).toEqual(['vp9', 'opus'])
  })

  it('saves an MP4 for "Plays anywhere"', async () => {
    const saveFolder = folder('compatible')
    const settings = downloadSettings({ kind: 'compatible' }, [180])
    const result = await downloadVideo({
      programs: local.programs,
      infoJson: local.infoJson,
      video,
      saveFolder,
      settings,
    }).result
    expect(result).toMatchObject({ file: join(saveFolder, 'Local clip [localvid_01].mp4') })
    expect(readdirSync(saveFolder)).toEqual(['Local clip [localvid_01].mp4'])
  })

  it('keeps the original type for audio only', async () => {
    const saveFolder = folder('audio')
    const settings = downloadSettings({ kind: 'audio' }, [180])
    const result = await downloadVideo({
      programs: local.programs,
      infoJson: local.infoJson,
      video,
      saveFolder,
      settings,
    }).result
    expect(result).toMatchObject({ file: join(saveFolder, 'Local clip [localvid_01].webm') })
  })

  it('saves the AAC stream as it is for M4A', async () => {
    const saveFolder = folder('m4a')
    const result = await downloadVideo({
      programs: local.programs,
      infoJson: local.infoJson,
      video,
      saveFolder,
      settings: downloadSettings({ kind: 'audio', format: 'm4a' }, [180]),
    }).result
    const file = join(saveFolder, 'Local clip [localvid_01].m4a')
    expect(result).toMatchObject({ status: 'saved', file })
    expect(readdirSync(saveFolder)).toHaveLength(1)
    // The same sound data as on the server, so it was not converted.
    const soundOf = (path: string) =>
      execFileSync(ffmpeg, ['-v', 'error', '-i', path, '-c', 'copy', '-f', 'md5', '-']).toString()
    expect(soundOf(file)).toBe(soundOf(join(root, 'server', 'aac.m4a')))
  })

  it('keeps the streams and saves nothing when the check fails', async () => {
    const saveFolder = folder('failed check')
    const settings = downloadSettings({ kind: 'best' }, [180])
    const result = await downloadVideo({
      programs: local.programs,
      infoJson: local.infoJson,
      video: { ...video, durationSeconds: 9 },
      saveFolder,
      settings,
    }).result
    if (result.status !== 'failed') throw new Error('The check should have failed')
    expect(result).toMatchObject({ step: 'check', problem: { kind: 'wrong-length' } })
    expect(readdirSync(result.workFolder)).toEqual(
      expect.arrayContaining(['video.f243.webm', 'video.f251.webm']),
    )
    expect(readdirSync(saveFolder)).toHaveLength(1)
  })
})
