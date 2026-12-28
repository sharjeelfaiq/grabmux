import { mkdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { QualityChoice } from '../../shared/src/facts/video/quality'
import { checkVideoLink } from '../../shared/src/facts/sites/video-link'
import { type Programs } from '@shared/backend/engines/programs'
import { EngineStore } from '../src/main/engines/store'
import { JobLog } from '../src/main/platform/job-log'
import { runProgram } from '../src/main/platform/run-program'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { downloadVideo } from '@shared/backend/downloads/download-video'
import { isProgressLine } from '@shared/backend/downloads/progress'
import { listQualities, soundOf } from '@shared/backend/video/qualities'
import { readDetails } from '@shared/backend/video/read-details'
import { SESSION_FILE, sessionArgs } from './youtube-session'

const USAGE = `Usage: npm run try -- <link> <quality> <folder>
  quality: best, compatible (Plays anywhere), audio, or a resolution such as 1080`

function parseQuality(text: string): QualityChoice | undefined {
  if (text === 'best' || text === 'compatible' || text === 'audio') return { kind: text }
  return /^\d{3,4}$/.test(text) ? { kind: 'resolution', resolution: Number(text) } : undefined
}

async function describe(ffprobe: string, file: string): Promise<string> {
  const lines: string[] = []
  await runProgram({
    file: ffprobe,
    args: [
      ...['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height'],
      ...['-of', 'compact=p=0:nk=0', '-i', file],
    ],
    onLine: (line) => lines.push(`  ${line}`),
  }).finished
  return lines.join('\n')
}

/** Runs the full download core once. Returns true if a checked file was saved. */
export async function tryDownload(
  args: readonly string[],
  loadPrograms: () => Promise<Programs>,
  logFolder: string,
  print: (line: string) => void,
  onStop: (stop: () => Promise<void>) => void = () => undefined,
): Promise<boolean> {
  const [linkText = '', qualityText = '', folderText = ''] = args
  const choice = parseQuality(qualityText)
  if (args.length !== 3 || !choice || !folderText) {
    print(USAGE)
    return false
  }
  const link = checkVideoLink(linkText)
  if (!link.ok) {
    print(link.message)
    return false
  }
  const saveFolder = resolve(folderText)
  mkdirSync(saveFolder, { recursive: true })

  const log = new JobLog(join(logFolder, `${Date.now()}.log`))
  try {
    const programs = await loadPrograms()
    print(`yt-dlp ${programs.ytDlp.version}, Deno ${programs.js.version}`)
    const reading = readDetails(programs, link.url, { log })
    onStop(reading.stop)
    const read = await reading.result
    if (read.status !== 'ok') {
      print(read.status === 'failed' ? `FAILED\n${read.output}` : `Not supported: ${read.reason}`)
      return false
    }
    const { details, infoJson } = read
    const qualities = listQualities(details)
    print(`${details.title} (${details.durationSeconds} seconds)`)
    print(`Available: ${qualities.map((quality) => quality.label).join(', ')}`)

    const settings = downloadSettings(
      choice,
      qualities.map((quality) => quality.resolution),
      soundOf(details),
    )
    if (settings.message) print(settings.message)
    const download = downloadVideo({
      programs,
      infoJson,
      video: details,
      saveFolder,
      settings,
      log,
      onLine: (line) => {
        if (!isProgressLine(line)) print(line)
      },
    })
    onStop(download.stop)
    const result = await download.result
    if (result.status !== 'saved') {
      print(`NOT SAVED\n${JSON.stringify(result, null, 2)}`)
      return false
    }
    print(`SAVED ${result.file}\n  ${statSync(result.file).size} bytes`)
    print(await describe(programs.ffprobe.path, result.file))
    return true
  } finally {
    await log.close()
    print(`Log: ${log.path}`)
  }
}

/** The engine for development commands, with the owner's test session if there is one. */
export async function developmentPrograms(root: string): Promise<Programs> {
  const data = join(root, '.dev')
  const store = new EngineStore({ bundled: join(root, 'vendor'), data: join(data, 'engines') })
  const programs = await store.prepare()
  const session = await sessionArgs(join(data, SESSION_FILE))
  if (session.length === 0) return programs
  console.log('Using your YouTube test session.')
  return { ...programs, ytDlp: { ...programs.ytDlp, leadingArgs: session } }
}

export async function main(root: string, args: readonly string[]): Promise<void> {
  let stop: (() => Promise<void>) | undefined
  process.once('SIGINT', () => void stop?.())
  const saved = await tryDownload(
    args,
    () => developmentPrograms(root),
    join(root, '.dev', 'logs'),
    console.log,
    (current) => (stop = current),
  )
  process.exitCode = saved ? 0 : 1
}
