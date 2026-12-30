import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { Backend } from '@shared/backend/backend'
import { SettingsStore } from '@shared/backend/database/settings'
import { Sessions } from '@shared/backend/sign-in/sessions'
import { parseDetails } from '@shared/backend/video/parse-details'
import { bestAudio, listQualities, soundOf } from '@shared/backend/video/qualities'
import type { Site } from '../../../../shared/src/facts/sites/sites'
import { openDatabase } from '../../../src/main/database/open-database'
import { testOptions } from '../../engine/backend-options'
import { sample } from '../samples'

const readSample = (site: Site, name = 'one') => {
  const samples = JSON.parse(sample(`${site}.json`)) as Record<string, object>
  return parseDetails(JSON.stringify(samples[name]), site)
}
const read = (site: Site, name?: string) => {
  const result = readSample(site, name)
  if (result.status !== 'ok') throw new Error(JSON.stringify(result))
  return result
}
const labels = (site: Site) => listQualities(read(site).details).map(({ label }) => label)

describe('Vimeo', () => {
  it('offers every resolution with the size that picture and sound have together', () => {
    const { details } = read('vimeo')
    expect(details).toMatchObject({
      id: 'vimeo:900000001',
      title: 'Red kites over the hill',
      channel: 'Kite Club',
      durationSeconds: 185,
    })
    expect(labels('vimeo')).toEqual(['1080p', '720p', '360p', '240p'])
    // Vimeo says 5438 kilobits for both.
    expect(listQualities(details)[0]?.estimatedBytes).toBe((5438 * 1000 * 185) / 8)
    expect(soundOf(details)).toEqual({ isInside: false, isCertain: true })
    expect(bestAudio(details, 'm4a')).toEqual({ estimatedBytes: (192 * 1000 * 185) / 8 })
  })

  it('keeps the key of a video that is not listed, and leaves out files without facts', () => {
    const { details, infoJson } = read('vimeo', 'unlisted')
    expect(details.id).toBe('vimeo:900000002-abc123def4')
    expect(infoJson).not.toContain('"http-')
    expect(listQualities(details).every(({ estimatedBytes }) => estimatedBytes)).toBe(true)
  })

  it('refuses a copy-protected video before anything is downloaded', () => {
    expect(readSample('vimeo', 'protected')).toEqual({ status: 'not-supported', reason: 'drm' })
  })

  it('names the languages of the subtitles', () => {
    const tracks = read('vimeo', 'one').details.subtitles
    expect(tracks.every(({ isAutomatic }) => !isAutomatic)).toBe(true)
    const names = (subtitles: object) => {
      const result = parseDetails(
        JSON.stringify({ id: '1', title: 'A', formats, subtitles }),
        'vimeo',
      )
      return result.status === 'ok' && result.details.subtitles.map(({ name }) => name)
    }
    const formats = [{ format_id: 'hls-1', ext: 'mp4', height: 240, vcodec: 'avc1' }]
    expect(names({ 'pt-BR': [{}], de: [{}], tlh: [{}] })).toEqual([
      'German',
      'Portuguese (BR)',
      'tlh',
    ])
  })
})

it('reads a video of Dailymotion, and lists its captions once', () => {
  const { details, infoJson } = read('dailymotion')
  expect(details).toMatchObject({ id: 'dailymotion:x9kite1', channel: 'Kite Club' })
  expect(details.publishedOn).toMatch(/^\d{4}-\d\d-\d\d$/)
  expect(labels('dailymotion')).toEqual(['1080p', '720p', '480p', '288p'])
  expect(soundOf(details)).toEqual({ isInside: true, isCertain: true })
  expect(details.subtitles).toEqual([{ id: 'en-auto', name: 'English', isAutomatic: true }])
  // yt-dlp gets them back in the same place.
  const sent = JSON.parse(infoJson) as { subtitles: object; automatic_captions: object }
  expect([sent.subtitles, Object.keys(sent.automatic_captions)]).toEqual([{}, ['en-auto']])
})

describe('Twitch and Kick', () => {
  it('shows how large a recording of many hours is, and names it by its link', () => {
    const { details } = read('twitch', 'recording')
    expect(details).toMatchObject({ id: 'twitch:900000001', channel: 'Kite Club' })
    expect(details.chapters.length).toBeGreaterThan(1)
    const [best] = listQualities(details)
    expect(best?.label).toBe('1080p')
    expect(best?.estimatedBytes).toBeCloseTo((6_168_686 * details.durationSeconds!) / 8, -3)
    expect(listQualities(details).every(({ estimatedBytes }) => estimatedBytes)).toBe(true)

    const kick = read('kick', 'recording').details
    expect(kick.id).toBe('kick:kiteclub/01a2a9ae-0000-7bfe-9e4f-46316d8a0001')
    expect(listQualities(kick).map(({ label }) => label)).toEqual([
      '1080p',
      '720p',
      '480p',
      '360p',
      '160p',
    ])
    // More than ten hours, about 43 GB.
    expect(listQualities(kick)[0]?.estimatedBytes).toBeGreaterThan(42e9)
  })

  it('offers all qualities of a clip, but not the one that was cut for phones', () => {
    const { details, infoJson } = read('twitch', 'clip')
    expect(details.id).toBe('twitch:RedKiteOverTheHill-abc123')
    expect(listQualities(details).map(({ label }) => label)).toEqual([
      '1080p',
      '720p',
      '480p',
      '360p',
    ])
    expect(infoJson).not.toContain('portrait')
    expect(read('kick', 'clip').details.id).toBe('kick:kiteclub/clip_01KITE0000000000000000001')
  })

  it('reads a stream that is still running, and refuses what is only for subscribers', () => {
    expect(read('twitch', 'running').details).toMatchObject({ isLive: true, durationSeconds: null })
    const reason = 'members-only'
    expect(readSample('kick', 'subscribers')).toEqual({ status: 'not-supported', reason })
  })
})

describe('a video with a password', () => {
  const LINK = 'https://vimeo.com/900000001'
  const PASSWORD = '--exec "red kite" 7'

  it('is read with it once, and the password is kept nowhere', async () => {
    const root = mkdtempSync(join(tmpdir(), 'grabmux-password-'))
    const script = join(root, 'fake.mjs')
    const seen = join(root, 'seen.json')
    writeFileSync(
      script,
      `import { writeFileSync } from 'node:fs'
       const args = process.argv.slice(2)
       writeFileSync(${JSON.stringify(seen)}, JSON.stringify(args))
       const given = args.find((one) => one.startsWith('--video-password='))
       if (given === ${JSON.stringify(`--video-password=${PASSWORD}`)}) console.log(${JSON.stringify(
         JSON.stringify((JSON.parse(sample('vimeo.json')) as { one: object }).one),
       )})
       else {
         console.error('ERROR: [vimeo] 900000001: ' + (given ? 'Wrong video password' : 'This video is protected by a password, use the --video-password option'))
         process.exitCode = 1
       }`,
    )
    const program = { path: process.execPath, version: '1' }
    const ytDlp = { ...program, leadingArgs: [script] }
    const secrets = { read: () => Promise.resolve(''), write: () => Promise.resolve() }
    const backend = new Backend({
      ...testOptions,
      sessions: new Sessions(join(root, 'sessions'), secrets),
      programs: () => Promise.resolve({ ytDlp, js: program, ffmpeg: program, ffprobe: program }),
      settings: new SettingsStore(openDatabase(':memory:'), root),
      logFolder: join(root, 'logs'),
      send: () => undefined,
    })
    const asked = () => JSON.parse(readFileSync(seen, 'utf8')) as string[]
    try {
      const without = await backend['video:details']({ text: LINK })
      expect(without).toMatchObject({ failure: { kind: 'password', site: 'vimeo' } })
      expect(without).not.toHaveProperty('failure.signIn')
      // Vimeo wants to know on which page its player is, and Grabmux names its own.
      expect(asked().join(' ')).toContain('--referer https://grabmux.app/')
      expect(asked().slice(-2)).toEqual(['--', 'https://player.vimeo.com/video/900000001'])

      const wrong = await backend['video:details']({ text: LINK, password: 'blue' })
      expect(wrong).toMatchObject({ failure: { kind: 'wrong-password' } })
      const right = await backend['video:details']({ text: LINK, password: PASSWORD })
      expect(right).toMatchObject({ status: 'ok', video: { id: 'vimeo:900000001' } })
      await backend['video:details']({ text: LINK })
      expect(asked().join(' ')).not.toContain('password')

      const logs = join(root, 'logs')
      const text = readdirSync(logs).map((name) => readFileSync(join(logs, name), 'utf8'))
      expect(text.join('')).toContain('"HIDDEN"')
      expect(text.join('')).not.toMatch(/red kite|blue/)
    } finally {
      rmSync(root, { recursive: true, force: true, maxRetries: 5 })
    }
  })
})
