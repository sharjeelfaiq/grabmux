// Reads real videos with and without the kept player (GM-227). `npm run measure kept` starts it, and
// docs/speed.md explains it. It is never automatic, because it asks YouTube.
import { mkdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import type { Programs } from '@shared/backend/engines/programs'
import { classifyFailure } from '@shared/backend/video/classify-failure'
import { listQualities } from '@shared/backend/video/qualities'
import { readDetails } from '@shared/backend/video/read-details'
import { JobLog } from '../src/main/platform/job-log'
import { readList } from './reliability'
import { developmentPrograms } from './try-download'

const STEPS = ['start', 'pages', 'player', 'challenges', 'rest'] as const
export type Seconds = Record<(typeof STEPS)[number], number>

/** Where the time goes: what follows a line of yt-dlp is the step that this line announces. */
export function secondsOf(lines: readonly { at: number; text: string }[], end: number): Seconds {
  const seconds: Seconds = { start: 0, pages: 0, player: 0, challenges: 0, rest: 0 }
  let step: keyof Seconds = 'start'
  let from = 0
  for (const { at, text } of lines) {
    const next = stepOf(text)
    if (!next) continue
    seconds[step] += (at - from) / 1000
    step = next
    from = at
  }
  seconds[step] += (end - from) / 1000
  return seconds
}

function stepOf(text: string): keyof Seconds | undefined {
  if (/^\[youtube\] \S+ Downloading player \w+-/.test(text)) return 'player'
  if (/^\[youtube\] \S+ Downloading /.test(text)) return 'pages'
  if (/^\[youtube\] \[jsc:/.test(text)) return 'challenges'
  if (/^\[debug\] (Sort order|Formats sorted)/.test(text)) return 'rest'
  return undefined
}

export type Read =
  | { status: 'ok'; total: number; seconds: Seconds; players: number; qualities: string }
  | { status: 'failed' | 'stopped'; reason: string }

class TimedLog extends JobLog {
  readonly start = performance.now()
  readonly lines: { at: number; text: string }[] = []
  now = () => performance.now() - this.start
  override write(text: string): void {
    this.lines.push({ at: this.now(), text })
    super.write(text)
  }
}

export async function readOnce(programs: Programs, link: string, logFile: string): Promise<Read> {
  const log = new TimedLog(logFile)
  const { details, ...read } = await readDetails(programs, link, log)
    .result.then((result) => ({
      ...result,
      details: result.status === 'ok' ? result.details : null,
    }))
    .finally(() => log.close())
  const end = log.now()
  if (read.status === 'not-supported') return { status: 'failed', reason: read.reason }
  if (read.status === 'failed') {
    const kind = classifyFailure(read.output)
    const isStop = kind === 'bot-check' || kind === 'rate-limit'
    return { status: isStop ? 'stopped' : 'failed', reason: kind }
  }
  const streams = details!.formats.map(({ format_id }) => format_id).sort()
  const labels = listQualities(details!).map(({ label }) => label)
  return {
    status: 'ok',
    total: end / 1000,
    seconds: secondsOf(log.lines, end),
    players: log.lines.filter(({ text }) => stepOf(text) === 'player').length,
    qualities: `${labels.join(', ')} (streams ${streams.join(' ')})`,
  }
}

export interface Pair {
  id: string
  before: Read
  kept: Read
}

const middle = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? NaN

/** The text for docs/speed.md. */
export function report(pairs: readonly Pair[]): string {
  const complete = pairs.flatMap(({ id, before, kept }) =>
    before.status === 'ok' && kept.status === 'ok' ? [{ id, before, kept }] : [],
  )
  const row = (cells: (string | number)[]) => `| ${cells.join(' | ')} |`
  const lines = [
    row(['Video', 'Before', 'Player kept', 'Player files fetched', 'Same qualities']),
    row(['---', '---', '---', '---', '---']),
    ...pairs.map(({ id, before, kept }) => {
      const time = (read: Read) =>
        read.status === 'ok' ? `${read.total.toFixed(1)} s` : read.reason
      const files = (read: Read) => (read.status === 'ok' ? read.players : '-')
      const isComplete = before.status === 'ok' && kept.status === 'ok'
      const isSame = isComplete && before.qualities === kept.qualities
      const same = isComplete ? (isSame ? 'yes' : 'NO') : '-'
      return row([id, time(before), time(kept), `${files(before)} and ${files(kept)}`, same])
    }),
  ]
  // The first video, and the first after YouTube has changed its player, cannot be faster.
  const later = complete.filter(({ kept }) => kept.players === 0)
  if (later.length > 0) {
    const both = (value: (read: Extract<Read, { status: 'ok' }>) => number) => {
      const [before, kept] = [
        middle(later.map((pair) => value(pair.before))),
        middle(later.map((pair) => value(pair.kept))),
      ]
      return [`${before.toFixed(1)} s`, `${kept.toFixed(1)} s`]
    }
    const names: Seconds | Record<string, string> = {
      start: 'yt-dlp starts',
      pages: 'Web page, settings and video data',
      player: 'Player script',
      challenges: 'Challenges',
      rest: 'yt-dlp finishes',
    }
    lines.push(
      '',
      `Middle values of the ${later.length} videos that found a kept player:`,
      '',
      row(['Step', 'Before', 'Player kept']),
      row(['---', '---', '---']),
      ...STEPS.map((step) => row([names[step]!, ...both(({ seconds }) => seconds[step])])),
      row(['All', ...both(({ total }) => total)]),
    )
  }
  const same = complete.filter(({ before, kept }) => before.qualities === kept.qualities)
  lines.push('', `The same list of qualities: ${same.length} of ${complete.length} videos.`)
  for (const { id, before, kept } of complete) {
    if (before.qualities === kept.qualities) continue
    lines.push(`${id} before: ${before.qualities}`, `${id} kept: ${kept.qualities}`)
  }
  return lines.join('\n')
}

/** Reads each video in both ways, and stops when YouTube asks for it. */
export async function comparePairs(
  ids: readonly string[],
  read: (id: string, way: 'before' | 'kept') => Promise<Read>,
  pause: () => Promise<unknown>,
): Promise<Pair[]> {
  const pairs: Pair[] = []
  for (const [index, id] of ids.entries()) {
    const reads: Partial<Pair> = {}
    // Neither way always gets the second turn, when parts of YouTube may answer faster.
    for (const way of index % 2 ? (['kept', 'before'] as const) : (['before', 'kept'] as const)) {
      if (index > 0 || reads.before) await pause()
      const result = await read(id, way)
      if (result.status === 'stopped') return pairs
      reads[way] = result
    }
    pairs.push({ id, before: reads.before!, kept: reads.kept! })
  }
  return pairs
}

export async function main(root: string, [count = '20']: readonly string[]): Promise<void> {
  const all = readList(readFileSync(join(root, '../docs', 'reliability.md'), 'utf8'))
  const wanted = Math.min(all.length, Math.max(2, Number(count) || 20))
  // Spread over the list, so that Shorts and long videos are among them.
  const videos = Array.from(
    { length: wanted },
    (_, i) => all[Math.floor((i * all.length) / wanted)]!,
  )
  const links = new Map(videos.map(({ id, link }) => [id, link]))

  const programs = await developmentPrograms(root)
  const { keep, ...ytDlp } = programs.ytDlp
  if (!keep) throw new Error('The file for yt-dlp could not be written, so nothing can be kept')
  rmSync(keep.cache, { recursive: true, force: true })
  const logs = join(root, '.dev', 'logs', 'measure-kept')
  mkdirSync(logs, { recursive: true })
  console.log(`yt-dlp ${ytDlp.version}, ${wanted} videos, each read twice. It waits between them.`)

  let number = 0
  const read = async (id: string, way: 'before' | 'kept') => {
    const used = way === 'kept' ? programs : { ...programs, ytDlp }
    const result = await readOnce(used, links.get(id)!, join(logs, `${Date.now()}-${way}.log`))
    const text = result.status === 'ok' ? `${result.total.toFixed(1)} s` : result.reason
    console.log(`${++number}/${wanted * 2} ${id} ${way}: ${text}`)
    return result
  }
  const pairs = await comparePairs([...links.keys()], read, () =>
    sleep(10_000 + Math.random() * 10_000),
  )
  if (pairs.length < wanted) {
    console.log('YouTube asked to stop. Wait a few hours before you run this again.')
  }
  console.log(`\nCopy from here to docs/speed.md:\n\n${report(pairs)}`)
}
