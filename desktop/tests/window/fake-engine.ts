import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { AUDIO_INPUT, ffmpeg, ffprobe, makeMedia, VIDEO_INPUT } from '../engine/local-video'

const samples = join(import.meta.dirname, '../samples')
export const sampleText = (name: string) => readFileSync(join(samples, name), 'utf8')

/** What the stand-in for yt-dlp does with one video. */
export interface Behaviour {
  title?: string
  /** Reading ends with this error. */
  readError?: string
  /** Not with a sign-in. */
  needsSignIn?: boolean
  /** When it starts. */
  planned?: { at: number; text: string }
  /** Without it, the video is not read. */
  password?: string
  /** How long reading the details takes. */
  readDelayMs?: number
  /** The name of its channel on YouTube, like "kites". */
  by?: string
  /** Like "20261225". */
  publishedOn?: string
  /** Better streams are left out, and yt-dlp warns that YouTube may hold them back. */
  heldBackAbove?: number
  /** One of tests/samples, for a video of another site, like 'vimeo.json' or 'bluesky.json#quote'. */
  sample?: string
  /** Streams with at least this many lines are copy-protected and left out. */
  protectedFrom?: number
  /** The words below it. */
  description?: string
  /** By language, or null for one that cannot be downloaded. Words, or a whole SRT. */
  subtitles?: Record<string, string | null>
  automaticCaptions?: Record<string, string | null>
  /** What a machine makes of those. */
  translations?: Record<string, string | null>
  /** Languages of the sound with what YouTube writes beside them. */
  sounds?: Record<string, string>
  /** As yt-dlp tells them. */
  chapters?: object[]
  clip?: { id: string; start: number; end: number }
  /** "broken" damages the file. */
  download?: { error: string; keepsStreams?: boolean } | 'hang' | 'broken'
  /** The behaviour is that of a playlist with this many videos. Every seventh is private. */
  listOf?: number
  /**
   * The behaviour is that of a part of a channel with this name, like "@kites/shorts". A profile of
   * TikTok is called "@kites".
   */
  channel?: string
  /** The list tells neither lengths nor dates, like one of Shorts. */
  isSilent?: boolean
  /** What the list says about its videos beside that, in their order. */
  marks?: object[]
  /** These playlists stand in the place of videos. */
  playlists?: string[]
  /** The first videos of the playlist. The others are works_00004 and so on. */
  firstIds?: string[]
  /** What a search for these words finds, as yt-dlp tells it. */
  results?: object[]
  /** Reading the playlist ends with an error after its videos. */
  listError?: string
}

// Runs in Node.js in place of yt-dlp.exe and understands only what Grabmux asks of it.
const SCRIPT = `
import { appendFileSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
const here = dirname(process.argv[1])
const args = process.argv.slice(2)
const fail = (text) => { console.error(text); process.exit(1) }
const videos = JSON.parse(readFileSync(join(here, 'videos.json'), 'utf8'))
if (args.at(-1).includes('/results?')) {
  const words = new URL(args.at(-1)).searchParams.get('search_query')
  const places = args[args.indexOf('--playlist-items') + 1]
  appendFileSync(join(here, 'calls.txt'), 'search ' + words + ' ' + places + '\\n')
  const { readError, results = [] } = videos[words] ?? {}
  if (readError) fail(readError)
  const [from, to] = places.split(':').map(Number)
  const found = results.slice(from - 1, to).map((one) => 'video ' + JSON.stringify({ ...one, playlist_title: words }) + '\\n')
  process.stdout.write(found.join('') + 'list ' + JSON.stringify({ title: words }) + '\\n')
} else if (args.includes('--flat-playlist') && !args.includes('--dump-single-json')) {
  const nameOf = (link) => new URL(link).searchParams.get('list') ?? new URL(link).pathname.slice(1)
  if (args[args.indexOf('--playlist-items') + 1] === '0') {
    const links = args.slice(args.lastIndexOf('--') + 1)
    for (const link of links) if (videos[nameOf(link)]) console.log('tab ' + link)
    process.exit(0)
  }
  const id = nameOf(args.at(-1))
  appendFileSync(join(here, 'calls.txt'), 'list ' + id + '\\n')
  const tab = id.split('/')[1]
  if (tab && !videos[id]) fail('ERROR: [youtube:tab] x: This channel does not have a ' + tab + ' tab')
  const { title, readError, listOf = 0, firstIds = [], listError, channel = 'Sample channel', playlists = [], isSilent, marks = [] } = videos[id] ?? {}
  if (readError) fail(readError)
  const keys = { TikTok: 'tiktok.', Vimeo: 'vimeo.', Dailymotion: 'dailymotion.', TwitchVod: 'twitch.', KickVOD: 'kick.', Soundcloud: 'soundcloud.' }
  const ie_key = Object.keys(keys).find((one) => new URL(args.at(-1)).host.includes(keys[one]))
  const list = ie_key ? { title } : { title, channel, playlist_count: listOf }
  const inEntry = ie_key
    ? { playlist_title: title, ie_key }
    : { playlist_title: title, playlist_channel: channel, playlist_count: listOf }
  let lines = ''
  for (const one of playlists) {
    const url = 'https://www.youtube.com/playlist?list=' + one
    lines += 'video ' + JSON.stringify({ id: one, title: videos[one].title, ie_key: 'YoutubeTab', url, ...inEntry }) + '\\n'
  }
  for (let place = 1; place <= listOf; place++) {
    const day = new Date(Date.now() - place * 24 * 60 * 60 * 1000).toISOString().slice(0, 10).replaceAll('-', '')
    const facts = { ...(!isSilent && { duration: 60 + place, upload_date: day }), ...marks[place - 1] }
    const shown = place % 7 ? { title: title + ' ' + place, ...facts } : {}
    lines += 'video ' + JSON.stringify({ id: firstIds[place - 1] ?? 'works_' + String(place).padStart(5, '0'), ...shown, ...inEntry }) + '\\n'
  }
  process.stdout.write(lines)
  if (listError) fail(listError)
  console.log('list ' + JSON.stringify(list))
} else if (!args.includes('--load-info-json')) {
  const link = new URL(args.at(-1))
  const id = link.searchParams.get('v') ?? link.pathname.split(/[/:]/).findLast(Boolean)
  appendFileSync(join(here, 'calls.txt'), 'read ' + id + '\\n')
  const { readError, needsSignIn } = videos[id] ?? {}
  if (readError && !(needsSignIn && args.includes('--cookies'))) fail(readError)
  const { password, planned } = videos[id] ?? {}
  if (planned && !args.includes('--ignore-no-formats-error')) fail('ERROR: ' + planned.text)
  const given = args.find((one) => one.startsWith('--video-password='))
  if (password && !given) fail('ERROR: [vimeo] ' + id + ': This video is protected by a password, use the --video-password option')
  if (password && given !== '--video-password=' + password) fail('ERROR: [vimeo] ' + id + ': Wrong video password')
  const file = videos[id]?.sample ? id + '.json' : 'details.json'
  const details = JSON.parse(readFileSync(join(here, file), 'utf8'))
  await new Promise((done) => setTimeout(done, videos[id]?.readDelayMs ?? 0))
  const list = (texts, url) =>
    Object.fromEntries(Object.keys(texts ?? {}).map((language) => [language, [{ name: names.of(language.split('-')[0]), url }]]))
  const names = new Intl.DisplayNames('en', { type: 'language' })
  if (planned) {
    console.error('WARNING: ' + planned.text)
    Object.assign(details, { live_status: 'is_upcoming', release_timestamp: planned.at / 1000 })
  }
  const { by } = videos[id] ?? {}
  if (by) Object.assign(details, { channel: by, channel_url: 'https://www.youtube.com/@' + by })
  if (videos[id]?.publishedOn) details.upload_date = videos[id].publishedOn
  const { title = details.title, subtitles, automaticCaptions, protectedFrom, translations, description = details.description } = videos[id] ?? {}
  const { heldBackAbove } = videos[id] ?? {}
  if (heldBackAbove && args.includes('--cookies')) {
    details.formats = details.formats.filter(({ height }) => !(height > heldBackAbove))
    console.error('WARNING: [youtube] ' + id + ': Some tv client https formats have been skipped as they are missing a URL. YouTube may have enabled the SABR-only streaming experiment for your account. See  https://github.com/yt-dlp/yt-dlp/issues/12482  for more details')
  }
  if (protectedFrom) {
    details._has_drm = true
    details.formats = details.formats.filter(({ height }) => !(height >= protectedFrom))
  }
  const { sounds, clip, chapters = [] } = videos[id] ?? {}
  if (sounds) {
    const one = details.formats.find(({ vcodec, acodec }) => vcodec === 'none' && acodec !== 'none')
    const inLanguage = ([language, format_note], place) =>
      ({ ...one, format_id: 'sound-' + place, language, format_note, language_preference: /original/.test(format_note) ? 10 : -1 })
    details.formats = [...details.formats.filter((format) => format.vcodec !== 'none'), ...Object.entries(sounds).map(inLanguage)]
  }
  const isPost = details._type === 'playlist'
  console.log(JSON.stringify(isPost ? details : { ...details, id: clip?.id ?? id, grabmux_clip: clip, title, description, chapters, subtitles: list(subtitles), automatic_captions: { ...list(automaticCaptions), ...list(translations, 'https://example.com/?tlang=x') } }))
} else if (args.includes('--skip-download')) {
  const { id } = JSON.parse(readFileSync('info.json', 'utf8'))
  const type = args[args.indexOf('--convert-subs') + 1]
  const texts = { ...videos[id].translations, ...videos[id].automaticCaptions, ...videos[id].subtitles }
  for (const language of args[args.indexOf('--sub-langs') + 1].split(',')) {
    const text = texts[language]
    if (text) writeFileSync('subs.' + language + '.' + type, text.startsWith('1\\n') ? text : '1\\n00:00:00,500 --> 00:00:02,000\\n' + text + '\\n')
    else console.error('WARNING: Unable to download video subtitles for ' + language + ': HTTP Error 429: Too Many Requests')
  }
} else {
  const { id } = JSON.parse(readFileSync('info.json', 'utf8'))
  const does = videos[id]?.download
  const progress = { status: 'downloading', downloaded_bytes: 50, total_bytes: 100, speed: 10 }
  console.log('@progress ' + JSON.stringify({ id: 'v', progress }))
  const isAudio = /^ba\\b/.test(args[args.indexOf('-f') + 1])
  const result = isAudio ? 'video.m4a' : 'video.' + (args[args.indexOf('--remux-video') + 1] ?? 'mp4')
  if (does === 'hang') {
    writeFileSync('video.f1.mp4.part', 'half')
    setInterval(() => {}, 1000)
  } else if (does) {
    if (does === 'broken' || does.keepsStreams) {
      copyFileSync(join(here, 'video.mkv'), 'video.f1.mkv')
      copyFileSync(join(here, 'video.m4a'), 'video.f2.m4a')
    }
    if (does !== 'broken') fail(does.error)
    writeFileSync(result, 'not a video')
  } else copyFileSync(join(here, result), result)
}
`

/** The files of this engine are three seconds long. */
function shortened(sample: string): string {
  const [file = '', name] = sample.split('#')
  const all = JSON.parse(sampleText(file)) as Record<string, object>
  // Some samples have several made-up videos, by name.
  const { one, recording = one } = all
  const details: { entries?: object[] } = (name ? all[name] : recording) ?? all
  const entries = details.entries?.map((entry) => ({ ...entry, duration: 3 }))
  return JSON.stringify({ ...details, duration: 3, ...(entries && { entries }) })
}

/** Creates the stand-in engine and answers with the programs for launchApp. */
export function fakeEngine(folder: string, videos: Record<string, Behaviour>): string {
  mkdirSync(folder, { recursive: true })
  const script = join(folder, 'yt-dlp.mjs')
  const details = JSON.parse(sampleText('4k.json')) as Record<string, unknown>
  writeFileSync(script, SCRIPT)
  writeFileSync(join(folder, 'details.json'), JSON.stringify({ ...details, duration: 3 }))
  writeFileSync(join(folder, 'videos.json'), JSON.stringify(videos))
  for (const [id, { sample }] of Object.entries(videos)) {
    if (sample) writeFileSync(join(folder, `${id}.json`), shortened(sample))
  }
  const sound = ['-c:a', 'aac']
  makeMedia(join(folder, 'video.m4a'), [...AUDIO_INPUT, ...sound])
  for (const name of ['video.mkv', 'video.mp4']) {
    makeMedia(join(folder, name), [...VIDEO_INPUT, ...AUDIO_INPUT, '-c:v', 'libopenh264', ...sound])
  }

  const version = 'test'
  return JSON.stringify({
    ytDlp: { path: process.execPath, version, leadingArgs: [script] },
    js: { path: process.execPath, version },
    ffmpeg: { path: ffmpeg, version },
    ffprobe: { path: ffprobe, version },
  })
}
