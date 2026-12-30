import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { downloadVideo, type DownloadRequest } from '@shared/backend/downloads/download-video'
import { downloadSettings } from '@shared/backend/video/download-settings'
import type { QualityChoice } from '../../../shared/src/facts/video/quality'
import { look, SECONDS, serveMinute } from './local-minute'
import { makeMedia, type LocalVideo } from './local-video'

// The video has 60 seconds, and the site says something else.
let root: string
let local: LocalVideo
let cut: LocalVideo
/** Sound that does not say how long it is, so FFprobe estimates it wrongly. */
let estimated: LocalVideo
/** Picture and sound together. */
let single: LocalVideo
beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-length-'))
  local = await serveMinute(join(root, 'server'))
  cut = await serveMinute(join(root, 'cut server'))
  const only = (file: string, codecs: object) => (info: Record<string, unknown>) => {
    const [{ url }] = info['formats'] as [{ url: string }]
    const ext = file.split('.')[1]
    info['formats'] = [
      { format_id: '1', url: new URL(file, url).href, ext, protocol: 'http', ...codecs },
    ]
  }
  estimated = await serveMinute(
    join(root, 'estimated server'),
    only('loud.mp3', { vcodec: 'none', acodec: 'mp3' }),
  )
  makeMedia(join(root, 'estimated server', 'loud.mp3'), [
    ...['-f', 'lavfi', '-i', `anoisesrc=duration=${SECONDS}:amplitude=0.5`],
    ...['-af', "volume='if(lt(t,20),1,0.001)':eval=frame", '-q:a', '2', '-write_xing', '0'],
  ])
  single = await serveMinute(
    join(root, 'single server'),
    only('both.mp4', { vcodec: 'avc1.42c00c', acodec: 'mp4a.40.2', width: 320, height: 180 }),
  )
  makeMedia(join(root, 'single server', 'both.mp4'), [
    ...[
      '-i',
      join(root, 'single server', 'h264.mp4'),
      '-i',
      join(root, 'single server', 'aac.m4a'),
    ],
    ...['-c', 'copy'],
  ])
  for (const name of ['h264.mp4', 'vp9.webm', 'aac.m4a', 'opus.webm']) {
    const file = join(root, 'cut server', name)
    const data = readFileSync(file)
    // An MP4 with its list at the end cannot be opened at all then, so both have streams in WebM too.
    writeFileSync(file, data.subarray(0, Math.round(data.length * 0.8)))
  }
})
afterAll(() => {
  local.server.close()
  cut.server.close()
  estimated.server.close()
  single.server.close()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

let count = 0
async function save(
  durationSeconds: number | null,
  more: Partial<DownloadRequest> = {},
  quality: QualityChoice = { kind: 'best' },
  from = local,
) {
  const saveFolder = join(root, `videos ${++count}`)
  mkdirSync(saveFolder)
  const lengths: number[] = []
  const request: DownloadRequest = {
    programs: from.programs,
    infoJson: from.infoJson,
    video: { id: 'localvid_01', title: 'Local: clip', durationSeconds },
    saveFolder,
    settings: downloadSettings(quality, [180]),
    onLength: (seconds) => lengths.push(Math.round(seconds)),
    ...more,
  }
  return { result: await downloadVideo(request).result, lengths, saveFolder }
}
const secondsOf = ({ result }: Awaited<ReturnType<typeof save>>) => {
  if (result.status !== 'saved') throw new Error(JSON.stringify(result))
  return look(result.file).seconds
}

describe.concurrent('a length that the site states wrongly', () => {
  it.each([55, 57, 67, 100])('saves the complete video when it says %i seconds', async (stated) => {
    const saved = await save(stated)
    expect(secondsOf(saved)).toBe(SECONDS)
    expect(saved.lengths).toEqual([SECONDS])
  })

  it('does the same for an MP4 and for sound alone', async () => {
    expect(secondsOf(await save(67, {}, { kind: 'audio' }))).toBe(SECONDS)
    expect(secondsOf(await save(67, {}, { kind: 'audio', format: 'mp3' }))).toBe(SECONDS)
    expect(secondsOf(await save(55, {}, { kind: 'best', container: 'mp4' }))).toBe(SECONDS)
  })

  it('says nothing about a length that fits', async () => {
    expect((await save(SECONDS)).lengths).toEqual([])
    expect((await save(SECONDS - 0.9)).lengths).toEqual([])
  })

  it('refuses streams that are cut off, whatever the site says', async () => {
    for (const stated of [SECONDS, 55, 67]) {
      const { result, lengths } = await save(stated, {}, { kind: 'best' }, cut)
      expect(result).toMatchObject({ step: 'check', problem: { kind: 'wrong-length' } })
      expect(lengths).toEqual([])
    }
    const { result } = await save(null, {}, { kind: 'best' }, cut)
    expect(result).toMatchObject({ step: 'check', problem: { kind: 'damaged' } })
    expect(secondsOf(await save(null))).toBe(SECONDS)
  })

  it('does not take a sample for the video, and does not download it again', async () => {
    const { result, saveFolder } = await save(150)
    if (result.status !== 'failed') throw new Error('It should have been refused')
    expect(result).toMatchObject({ problem: { kind: 'wrong-length', isWhole: true } })
    const again = await downloadVideo({
      programs: local.programs,
      infoJson: local.infoJson,
      video: { id: 'localvid_01', title: 'Local: clip', durationSeconds: 150 },
      saveFolder,
      settings: downloadSettings({ kind: 'best' }, [180]),
      workFolder: result.workFolder,
      onRestart: (reason) => expect(reason).toBe('nothing'),
    }).result
    expect(again).toMatchObject({ problem: { isWhole: true } })
  })

  it('cuts a part where the user wants it, and at the real end at the latest', async () => {
    const part = (start: number, end: number | null) => ({ part: { start, end } })
    const middle = await save(67, part(10, 20))
    expect(secondsOf(middle)).toBe(10)
    expect(middle.lengths).toEqual([SECONDS])
    expect(secondsOf(await save(67, part(40, 65)))).toBe(20)
    expect(secondsOf(await save(55, part(40, null)))).toBe(20)
    const behind = await save(67, part(62, 65))
    expect(behind.result).toMatchObject({ status: 'failed', step: 'merge' })
  })

  it('begins exactly where the user wants it, also up to the end', async () => {
    for (const [stated, end] of [
      [67, null],
      [55, null],
      [67, 65],
    ] as const) {
      const part = { start: 41.5, end, isExact: true as const }
      const saved = await save(stated, { part }, { kind: 'best', part })
      expect(saved.result).toMatchObject({ status: 'saved', notes: [] })
      expect(Math.abs(secondsOf(saved) - 18.5)).toBeLessThanOrEqual(0.5)
    }
  })

  it('believes what was read and not what a file only estimates', async () => {
    const saved = await save(SECONDS, {}, { kind: 'audio', format: 'opus' }, estimated)
    expect(saved.result).toMatchObject({ status: 'saved', notes: [] })
    expect(saved.lengths).toEqual([])
    expect(secondsOf(saved)).toBe(SECONDS)
  })

  it('refuses sound that is shorter if a piece of it would look complete', async () => {
    const { result } = await save(67, {}, { kind: 'audio' }, estimated)
    expect(result).toMatchObject({ step: 'check', problem: { kind: 'wrong-length' } })
    // Nothing says that something is missing here, so it is saved as before.
    for (const stated of [55, null]) {
      const saved = await save(stated, {}, { kind: 'audio' }, estimated)
      expect(saved.result).toMatchObject({ status: 'saved', notes: [] })
    }
  })

  it.each([55, 67])('does the same for a video in one file, stated as %i', async (stated) => {
    const saved = await save(stated, {}, { kind: 'best' }, single)
    expect(secondsOf(saved)).toBe(SECONDS)
    expect(single.requests.filter((name) => name === 'both.mp4').length).toBeLessThanOrEqual(2)
  })

  it('splits it into chapters up to the real end', async () => {
    const chapters = [
      { number: '01', title: 'One', startSeconds: 0, endSeconds: 30 },
      { number: '02', title: 'Two', startSeconds: 30, endSeconds: 55 },
    ]
    const split = { chapters, keepsWhole: false }
    const { result } = await save(55, { split, chapters })
    if (result.status !== 'saved') throw new Error(JSON.stringify(result))
    expect(result.files?.map(({ file }) => look(file).seconds)).toEqual([30, 30])
  })
})
