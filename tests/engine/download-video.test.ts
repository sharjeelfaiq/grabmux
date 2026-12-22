import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { downloadSettings } from '../../src/main/video/download-settings'
import { downloadVideo } from '../../src/main/video/download-video'
import { serveLocalVideo, type LocalVideo } from './local-video'

const link = 'https://www.youtube.com/watch?v=localvid_01'
const video = { id: 'localvid_01', title: 'Local: clip' }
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
  it('merges the best streams into one MKV and keeps the streams', async () => {
    // A percent sign and spaces must not confuse yt-dlp.
    const saveFolder = folder('100% best (ext)s')
    writeFileSync(join(saveFolder, 'Local clip [localvid_01].mkv'), 'already here')
    const settings = downloadSettings({ kind: 'best' }, [180])
    const result = await downloadVideo({
      programs: local.programs,
      link,
      video,
      saveFolder,
      settings,
    }).result
    expect(result).toMatchObject({
      status: 'saved',
      file: join(saveFolder, 'Local clip [localvid_01] (2).mkv'),
    })
    expect(readdirSync(result.workFolder).sort()).toEqual(['video.f243.webm', 'video.f251.webm'])
  })

  it('saves an MP4 for "Plays anywhere"', async () => {
    const saveFolder = folder('compatible')
    const settings = downloadSettings({ kind: 'compatible' }, [180])
    const result = await downloadVideo({
      programs: local.programs,
      link,
      video,
      saveFolder,
      settings,
    }).result
    expect(result).toMatchObject({ file: join(saveFolder, 'Local clip [localvid_01].mp4') })
    expect(readdirSync(result.workFolder).sort()).toEqual(['video.f134.mp4', 'video.f140.m4a'])
  })

  it('keeps the original type for audio only', async () => {
    const saveFolder = folder('audio')
    const settings = downloadSettings({ kind: 'audio' }, [180])
    const result = await downloadVideo({
      programs: local.programs,
      link,
      video,
      saveFolder,
      settings,
    }).result
    expect(result).toMatchObject({ file: join(saveFolder, 'Local clip [localvid_01].webm') })
  })
})
