// The 50-video test of GM-043. docs/reliability.md explains it and holds the list.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import type { Programs } from '@shared/backend/engines/programs'
import { runProgram } from '../src/main/platform/run-program'
import { classifyFailure } from '@shared/backend/downloads/classify-failure'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { downloadVideo } from '@shared/backend/downloads/download-video'
import { listQualities, soundOf } from '@shared/backend/video/qualities'
import { readDetails } from '@shared/backend/video/read-details'
import {
  isWithoutStreams,
  nearestResolution,
  type QualityChoice,
} from '../../shared/src/facts/video/quality'
import { checkVideoLink } from '../../shared/src/facts/sites/video-link'
import { developmentPrograms } from './try-download'

export interface TestVideo {
  id: string
  link: string
  quality: QualityChoice
}
export type Outcome =
  | { result: 'passed'; file: string }
  | { result: 'failed'; reason: string }
  /** YouTube asks to stop, which says nothing about this video. */
  | { result: 'stopped'; reason: string }
export type Results = Record<string, Outcome>
/** What the website says about a test beside its numbers. scripts/reliability-page.ts reads it. */
export interface TestFacts {
  appVersion: string
  engineVersion: string
  signedIn: boolean
  /** The day of the last video. */
  date: string
  stopped: 'bot-check' | 'rate-limit' | 'other' | null
}
export const RESULTS_FILE = 'reliability.json'
export const FACTS_FILE = 'reliability-facts.json'

type StopReason = 'bot-check' | 'rate-limit'

const TARGET = 48

/** One result must not mix two versions, or videos with and without a sign-in. */
export const isSameTest = (a: TestFacts, b: TestFacts): boolean =>
  a.appVersion === b.appVersion && a.engineVersion === b.engineVersion && a.signedIn === b.signedIn

/** Reads the table in docs/reliability.md. */
export function readList(text: string): TestVideo[] {
  const rows = text.matchAll(/^\| *\d+ *\| \[.+\]\((https:\S+)\) .*\| ([^|]+?) *\|$/gm)
  return [...rows].map(([, address = '', quality = '']) => {
    const link = checkVideoLink(address)
    if (!link.ok) throw new Error(`${address}: ${link.message}`)
    return { id: link.id, link: link.url, quality: qualityOf(quality) }
  })
}

function qualityOf(text: string): QualityChoice {
  if (text === 'Best') return { kind: 'best' }
  if (text === 'Plays anywhere') return { kind: 'compatible' }
  if (text === 'Audio only') return { kind: 'audio' }
  const resolution = Number(/^(\d+)p$/.exec(text)?.[1])
  if (!resolution) throw new Error(`Unknown quality "${text}"`)
  return { kind: 'resolution', resolution }
}

/** Tests every video that has no result yet. Stops when YouTube asks for it. */
export async function runList(
  videos: readonly TestVideo[],
  results: Results,
  test: (video: TestVideo) => Promise<Outcome>,
  save: (results: Results) => void,
  pause: () => Promise<unknown>,
): Promise<'finished' | 'stopped'> {
  const waiting = videos.filter(({ id }) => !results[id])
  for (const [index, video] of waiting.entries()) {
    if (index > 0) await pause()
    const outcome = await test(video)
    if (outcome.result === 'stopped') return 'stopped'
    results[video.id] = outcome
    save(results)
  }
  return 'finished'
}

interface Stream {
  codec_type?: string
  codec_name?: string
  width?: number
  height?: number
}

/** Compares a finished file with what was asked for. FFprobe has checked the rest. */
export function findMismatch(
  streams: readonly Stream[],
  quality: QualityChoice,
  available: readonly number[],
): string | undefined {
  const video = streams.find(({ codec_type }) => codec_type === 'video')
  const audio = streams.find(({ codec_type }) => codec_type === 'audio')
  if (quality.kind === 'audio') return video && 'It has a picture, but only sound was asked for'
  if (quality.kind === 'compatible') {
    const codecs = `${video?.codec_name} and ${audio?.codec_name}`
    return codecs === 'h264 and aac' ? undefined : `It has ${codecs} instead of h264 and aac`
  }
  if (isWithoutStreams(quality)) return 'It has a video, but only files were asked for'
  const wanted =
    quality.kind === 'best'
      ? Math.max(...available)
      : (nearestResolution(quality.resolution, available) ?? quality.resolution)
  const actual = Math.min(video?.width ?? 0, video?.height ?? 0)
  return actual === wanted ? undefined : `It has ${actual}p instead of ${wanted}p`
}

/** Downloads and checks one video, and deletes the file. */
export async function testVideo(programs: Programs, video: TestVideo): Promise<Outcome> {
  const folder = mkdtempSync(join(tmpdir(), 'grabmux-reliability-'))
  const failed = (output: string): Outcome => {
    const kind = classifyFailure(output)
    const isStop = kind === 'bot-check' || kind === 'rate-limit'
    const lastLine = output.trim().split('\n').at(-1) ?? ''
    return { result: isStop ? 'stopped' : 'failed', reason: `${kind}: ${lastLine}` }
  }
  try {
    const read = await readDetails(programs, video.link).result
    if (read.status === 'failed') return failed(read.output)
    if (read.status !== 'ok') return { result: 'failed', reason: read.reason }
    const available = listQualities(read.details).map(({ resolution }) => resolution)
    const download = await downloadVideo({
      programs,
      infoJson: read.infoJson,
      video: read.details,
      settings: downloadSettings(video.quality, available, soundOf(read.details)),
      saveFolder: folder,
    }).result
    if (download.status === 'stopped') return { result: 'stopped', reason: 'It was stopped' }
    if (download.status === 'failed') {
      if (download.step !== 'check') return failed(download.output)
      return { result: 'failed', reason: `check: ${JSON.stringify(download.problem)}` }
    }
    const streams = await streamsOf(programs.ffprobe.path, download.file)
    const mismatch = findMismatch(streams, video.quality, available)
    if (mismatch) return { result: 'failed', reason: mismatch }
    const text = streams.map(({ codec_name, width, height }) =>
      width ? `${codec_name} ${width}x${height}` : codec_name,
    )
    return { result: 'passed', file: text.join(', ') }
  } finally {
    rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  }
}

async function streamsOf(ffprobe: string, file: string): Promise<Stream[]> {
  const lines: string[] = []
  const entries = 'stream=codec_type,codec_name,width,height'
  await runProgram({
    file: ffprobe,
    args: ['-v', 'error', '-show_entries', entries, '-of', 'json', '-i', file],
    onLine: (line) => lines.push(line),
  }).finished
  return (JSON.parse(lines.join('\n')) as { streams: Stream[] }).streams
}

export async function main(root: string): Promise<void> {
  const videos = readList(readFileSync(join(root, '../docs', 'reliability.md'), 'utf8'))
  const file = join(root, '.dev', RESULTS_FILE)
  const factsFile = join(root, '.dev', FACTS_FILE)
  const results = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Results) : {}
  const programs = await developmentPrograms(root)
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
    version: string
  }
  const facts: TestFacts = {
    appVersion: version,
    engineVersion: programs.ytDlp.version,
    signedIn: programs.ytDlp.leadingArgs?.includes('--cookies') ?? false,
    date: '',
    stopped: 'other',
  }
  if (Object.keys(results).length > 0 && existsSync(factsFile)) {
    const before = JSON.parse(readFileSync(factsFile, 'utf8')) as TestFacts
    if (!isSameTest(before, facts)) {
      console.log(`The saved results are from another version or sign-in. Delete ${file} first.`)
      process.exitCode = 1
      return
    }
  }
  const saveFacts = (stopped: TestFacts['stopped']) => {
    const date = new Date().toISOString().slice(0, 10)
    writeFileSync(factsFile, JSON.stringify({ ...facts, date, stopped }, null, 2))
  }
  let lastReason = ''
  const test = async (video: TestVideo) => {
    const outcome = await testVideo(programs, video)
    const text = outcome.result === 'passed' ? outcome.file : outcome.reason
    lastReason = text
    const place = videos.indexOf(video) + 1
    console.log(`${place}/${videos.length} ${video.id} ${outcome.result}: ${text}`)
    return outcome
  }
  const save = () => {
    writeFileSync(file, JSON.stringify(results, null, 2))
    // Whoever ends the test by hand leaves this.
    saveFacts('other')
  }
  const pause = () => sleep(20_000 + Math.random() * 20_000)
  const end = await runList(videos, results, test, save, pause)
  if (end === 'stopped') saveFacts(/^(bot-check|rate-limit)/.exec(lastReason)?.[1] as StopReason)
  else if (lastReason) saveFacts(null)

  const passed = videos.filter(({ id }) => results[id]?.result === 'passed').length
  if (end === 'stopped') {
    console.log('YouTube asked to stop. Wait a few hours, then run the same command again.')
  }
  console.log(`${passed} of ${videos.length} passed. The target is ${TARGET}.`)
  process.exitCode = passed >= TARGET ? 0 : 1
}
