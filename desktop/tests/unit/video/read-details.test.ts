import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Programs } from '@shared/backend/engines/programs'
import { listQualities } from '@shared/backend/video/qualities'
import { parseDetails } from '@shared/backend/video/parse-details'
import { readDetails } from '@shared/backend/video/read-details'
import { commonArgs } from '@shared/backend/engines/yt-dlp'
import { sample, sampleDetails } from '../samples'

describe('parseDetails', () => {
  it('returns the title, channel, length, thumbnail and formats', () => {
    const details = sampleDetails('4k')
    expect(details).toMatchObject({
      id: 'sample4k_01',
      title: 'Sample 4K film: part 1/2',
      channel: 'Sample channel',
      durationSeconds: 635,
      thumbnailUrl: 'https://i.ytimg.com/vi/sample4k_01/maxresdefault.jpg',
    })
    expect(details.formats.map((f) => f.format_id)).toContain('401')
    expect(details.formats.map((f) => f.format_id)).not.toContain('sb0')
  })

  it.each([
    // The address that stays when the channel changes its name.
    [
      { channel_url: 'https://www.youtube.com/channel/UCLA_DiR1FfKNvjuUpBHmylQ' },
      '/channel/UCLA_DiR1FfKNvjuUpBHmylQ',
    ],
    [{ uploader_url: 'https://www.youtube.com/@NASA' }, '/@NASA'],
    [{ channel_url: 'https://films.example/nasa' }, undefined],
    [{ channel_url: null }, undefined],
  ])('knows where the channel is, if Grabmux can read it: %j', (addresses, end) => {
    const answer = JSON.parse(sample('4k.json')) as object
    const result = parseDetails(JSON.stringify({ ...answer, ...addresses }))
    const link = result.status === 'ok' ? result.details.channelLink : null
    if (end === undefined) expect(link).toBeUndefined()
    else expect(link).toContain(end)
  })

  it.each([
    ['20261225', '2026-12-25'],
    ['soon', null],
    [undefined, null],
    [20261225, null],
  ])('reads %j as the day %j', (upload_date, publishedOn) => {
    const video = { ...(JSON.parse(sample('4k.json')) as object), upload_date }
    expect(parseDetails(JSON.stringify(video))).toMatchObject({ details: { publishedOn } })
  })

  it.each(['live', 'upcoming', 'drm'])('reports a %s video as not supported', (reason) => {
    expect(parseDetails(sample(`${reason}.json`))).toEqual({ status: 'not-supported', reason })
  })

  it.each([
    ['private', 'private'],
    ['subscriber_only', 'members-only'],
    ['premium_only', 'purchase'],
  ])('refuses a %s video that a signed-in user could open', (availability, reason) => {
    const video = { ...(JSON.parse(sample('4k.json')) as object), availability }
    expect(parseDetails(JSON.stringify(video))).toEqual({ status: 'not-supported', reason })
  })

  it.each(['', 'null', '{"id":"x"}', '{"id":1,"title":"x"}'])('fails on %j', (text) => {
    expect(parseDetails(text).status).toBe('failed')
  })
})

it('runs yt-dlp with only the options that Grabmux sets', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'grabmux-details-'))
  try {
    const script = join(dir, 'fake.mjs')
    writeFileSync(
      script,
      `import { readFileSync, writeFileSync } from 'node:fs'
       writeFileSync(${JSON.stringify(join(dir, 'args.json'))}, JSON.stringify(process.argv.slice(2)))
       console.log(readFileSync(${JSON.stringify(join(import.meta.dirname, '../../samples/hd-only.json'))}, 'utf8'))`,
    )
    const programs: Programs = {
      ytDlp: { path: process.execPath, version: '1', leadingArgs: [script] },
      js: { path: 'C:\\engines\\deno.exe', version: '1' },
      ffmpeg: { path: 'C:\\app\\ffmpeg\\ffmpeg.exe', version: '1' },
      ffprobe: { path: 'C:\\app\\ffmpeg\\ffprobe.exe', version: '1' },
    }
    const link = 'https://www.youtube.com/watch?v=samplehd_01'
    const result = await readDetails(programs, link).result
    expect(result.status === 'ok' && JSON.parse(result.infoJson)).toMatchObject({
      id: 'samplehd_01',
    })
    const args = JSON.parse(readFileSync(join(dir, 'args.json'), 'utf8')) as string[]
    expect(args).toEqual(
      expect.arrayContaining([
        '--ignore-config',
        '--no-playlist',
        'deno:C:\\engines\\deno.exe',
        'C:\\app\\ffmpeg',
        '--dump-single-json',
      ]),
    )
    expect(args.slice(-2)).toEqual(['--', link])
    expect(args.join(' ')).not.toContain('cookies')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

it('lets yt-dlp use one plugin folder and one cache, and none without them', () => {
  const program = { path: 'C:\\engines\\a.exe', version: '1' }
  const programs: Programs = { ytDlp: program, js: program, ffmpeg: program, ffprobe: program }
  const plain = commonArgs(programs, '')
  expect(plain).toEqual(expect.arrayContaining(['--no-plugin-dirs', '--no-cache-dir']))
  expect(plain).not.toContain('--plugin-dirs')
  const args = commonArgs(programs, '', { cache: 'C:\\cache', plugins: 'C:\\plugins' }).join(' ')
  // The first option forgets every folder that yt-dlp would look into by itself.
  expect(args).toContain('--no-plugin-dirs --plugin-dirs C:\\plugins --cache-dir C:\\cache')
})

describe('subtitles', () => {
  const listed = (lists: object) => {
    const result = parseDetails(JSON.stringify({ id: 'a', title: 'A', ...lists }))
    if (result.status !== 'ok') throw new Error(result.status)
    return result.details.subtitles.map(({ id, name, isAutomatic }) =>
      [id, name, isAutomatic ? 'automatic' : 'real'].join(' '),
    )
  }
  const file = (name: string, url = 'https://example.com/a') => [{ ext: 'srt', name, url }]
  const translated = 'https://example.com/a?lang=en&tlang=de'

  it('lists real subtitles by name, and captions only in the spoken language', () => {
    expect(
      listed({
        subtitles: {
          'pt-BR': file('Portuguese (Brazil)'),
          en: file('English'),
          live_chat: [{ ext: 'json' }],
          ko: [],
          'b,ad': file('Bad'),
        },
        automatic_captions: {
          'en-orig': file('English (Original)'),
          en: file('English'),
          de: file('German', translated),
        },
      }),
    ).toEqual(['en English real', 'pt-BR Portuguese (Brazil) real', 'en-orig English automatic'])
  })

  it('keeps the translations apart, without those that are there as real subtitles', () => {
    const lists = {
      subtitles: { fr: file('French') },
      automatic_captions: {
        'en-orig': file('English (Original)'),
        hi: file('Hindi', translated),
        fr: file('French', translated),
        de: file('German', translated),
      },
    }
    const result = parseDetails(JSON.stringify({ id: 'a', title: 'A', ...lists }))
    expect(result.status === 'ok' && result.details.translations).toEqual([
      { id: 'de', name: 'German', isAutomatic: true, isTranslated: true },
      { id: 'hi', name: 'Hindi', isAutomatic: true, isTranslated: true },
    ])
  })

  it('lists captions without a mark for the original, but not one under a used name', () => {
    const automatic_captions = { en: file('English'), fr: file('French') }
    expect(listed({ subtitles: { fr: file('French') }, automatic_captions })).toEqual([
      'fr French real',
      'en English automatic',
    ])
  })

  it.each([{}, { subtitles: null }, { subtitles: {}, automatic_captions: {} }, { subtitles: 'x' }])(
    'accepts a video without subtitles: %j',
    (lists) => expect(listed(lists)).toEqual([]),
  )
})

describe('copy protection', () => {
  const withDrm = (has_drm: true | 'maybe') => {
    const info = JSON.parse(sample('4k.json')) as { formats: Record<string, unknown>[] }
    const formats = info.formats.map((format) =>
      Number(format['height']) >= 1440 ? { ...format, has_drm } : format,
    )
    return JSON.stringify({ ...info, formats })
  }
  const read = (json: string) => {
    const result = parseDetails(json)
    if (result.status !== 'ok') throw new Error(result.status)
    return result
  }

  it.each([true, 'maybe'] as const)('offers only unprotected qualities: %s', (has_drm) => {
    const { details, infoJson } = read(withDrm(has_drm))
    expect(details.isPartlyProtected).toBe(true)
    expect(listQualities(details)[0]?.label).toBe('1080p')
    // yt-dlp gets this for the download, so it cannot pick a protected stream.
    expect(infoJson).not.toContain('has_drm')
    expect(infoJson).toContain('"format_id":"399"')
    expect((JSON.parse(infoJson) as { title: string }).title).toBe(details.title)
  })

  it('knows when yt-dlp has already left out protected qualities', () => {
    const info = JSON.parse(sample('4k.json')) as object
    expect(read(JSON.stringify({ ...info, _has_drm: true })).details.isPartlyProtected).toBe(true)
  })

  it('leaves a video without protection as it is', () => {
    const { details, infoJson } = read(sample('4k.json'))
    expect(details.isPartlyProtected).toBe(false)
    expect(listQualities(details)[0]?.label).toBe('2160p')
    expect(infoJson).toBe(sample('4k.json'))
  })
})

describe('a video that YouTube offers only in a low quality', () => {
  const WARNING =
    'WARNING: [youtube] sample4k_01: Some tv client https formats have been skipped as they are missing a URL. YouTube may have enabled the SABR-only streaming experiment for your account.'
  const isHeldBack = async (highest: number, warning: string) => {
    const dir = mkdtempSync(join(tmpdir(), 'grabmux-held-back-'))
    const info = JSON.parse(sample('4k.json')) as { formats: { height?: number }[] }
    const formats = info.formats.filter(({ height }) => !height || height <= highest)
    const json = JSON.stringify({ ...info, formats })
    const script = join(dir, 'fake.mjs')
    writeFileSync(
      script,
      `console.error(${JSON.stringify(warning)})\nconsole.log(${JSON.stringify(json)})`,
    )
    const program = { path: process.execPath, version: '1' }
    const ytDlp = { ...program, leadingArgs: [script] }
    const programs: Programs = { ytDlp, js: program, ffmpeg: program, ffprobe: program }
    try {
      const run = readDetails(programs, 'https://www.youtube.com/watch?v=sample4k_01')
      const result = await run.result
      return result.status === 'ok' && result.details.isHeldBack
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }

  it('is recognised by the warning of yt-dlp', async () => {
    expect(await isHeldBack(360, WARNING)).toBe(true)
  })
  it('is not blamed on YouTube without that warning', async () => {
    expect(await isHeldBack(360, 'WARNING: something else')).toBe(false)
  })
  it('is not mentioned when better versions came in another way', async () => {
    expect(await isHeldBack(2160, WARNING)).toBe(false)
  })
})
