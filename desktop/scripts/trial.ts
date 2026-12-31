// The trial of GM-137: tries real links of the owner with the code of the app. docs/sites.md
// explains it. It is never automatic, because it asks the sites.
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { setTimeout as sleep } from 'node:timers/promises'
import type { Programs } from '@shared/backend/engines/programs'
import { hidePrivateText } from '@shared/backend/common/private-text'
import { classifyFailure } from '@shared/backend/engines/classify-failure'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { downloadVideo } from '@shared/backend/downloads/download-video'
import { failureKind } from '@shared/backend/downloads/failure-kind'
import { listQualities, soundOf, usableQuality } from '@shared/backend/video/qualities'
import { readDetails } from '@shared/backend/video/read-details'
import { FAILURES, type FailureKind } from '@shared/facts/problems/failures'
import { nameOfSite, siteOf } from '@shared/facts/sites/sites'
import { checkVideoLink } from '@shared/facts/sites/video-link'
import { JobLog } from '../src/main/platform/job-log'
import { developmentPrograms } from './try-download'

export interface Trial {
  /** Null when the details could not be read. */
  seconds: number | null
  qualities: string[]
  /** The size of the checked file, which is deleted afterwards. */
  megabytes: number | null
  problem: string | null
  kind?: FailureKind
}

/** What yt-dlp said, without anything that shows which video it was. */
export function errorsIn(output: string, videoId: string): string {
  const parts = videoId.split(/[:/]/).filter((part) => part.length > 4)
  const lines = output.split(/\r?\n/).filter((line) => line.startsWith('ERROR:'))
  const hidden = (line: string) =>
    parts.reduce(
      (text, part) => text.replaceAll(part, '...'),
      hidePrivateText(line).replace(/https?:\/\/\S+/g, 'https://...'),
    )
  return lines.map((line) => hidden(line).slice(0, 300)).join(' ')
}

async function tryLink(
  programs: Programs,
  link: { id: string; url: string },
  folder: string,
  log: JobLog,
) {
  const trial: Trial = { seconds: null, qualities: [], megabytes: null, problem: null }
  const failed = (kind: FailureKind, output = '') =>
    Object.assign(trial, {
      kind,
      problem: [`${kind}: ${FAILURES[kind].title}`, errorsIn(output, link.id)].join(' ').trim(),
    })
  const start = performance.now()
  const read = await readDetails(programs, link.url, { log }).result
  if (read.status === 'not-supported') return failed(read.reason)
  if (read.status !== 'ok') return failed(classifyFailure(read.output), read.output)
  trial.seconds = (performance.now() - start) / 1000
  const { details, infoJson } = read
  const qualities = listQualities(details)
  trial.qualities = qualities.map(({ label }) => label)
  const resolutions = qualities.map(({ resolution }) => resolution)
  const choice = usableQuality({ kind: 'compatible' }, details, 'mp4')
  const settings = downloadSettings(choice, resolutions, soundOf(details))
  const input = { programs, infoJson, video: details, saveFolder: folder, settings, log }
  const result = await downloadVideo({ ...input, onLine: () => undefined }).result
  if (result.status === 'stopped') return failed('unknown')
  if (result.status !== 'saved') {
    return failed(
      await failureKind(result, siteOf(details.id)),
      'output' in result ? result.output : '',
    )
  }
  trial.megabytes = statSync(result.file).size / 1024 ** 2
  return trial
}

/** One line for each link, with a number in place of the link. */
export function report(trials: readonly Tried[]): string {
  const counts = new Map<string, { all: number; saved: number }>()
  const lines = trials.map(({ videoId, trial }) => {
    const site = nameOfSite(siteOf(videoId))
    const count = counts.get(site) ?? { all: 0, saved: 0 }
    counts.set(site, count)
    count.all++
    if (trial.megabytes !== null) count.saved++
    const facts = [
      trial.megabytes === null
        ? 'NOT SAVED'
        : `saved and checked, ${trial.megabytes.toFixed(1)} MB`,
      trial.seconds !== null && `details in ${trial.seconds.toFixed(1)} s`,
      trial.qualities.length > 0 && trial.qualities.join(', '),
      trial.problem,
    ]
    return `${site} ${count.all}: ${facts.filter(Boolean).join('; ')}`
  })
  const sums = [...counts].map(([site, { all, saved }]) => `${site}: ${saved} of ${all} saved`)
  return [...sums, '', ...lines].join('\n')
}

/** The links stay in .dev, which never goes into the repository. */
async function askForLinks(file: string, question: string): Promise<string> {
  if (existsSync(file)) return readFileSync(file, 'utf8')
  console.log(`${question} Then press Enter on an empty line.`)
  const terminal = createInterface({ input: process.stdin })
  const lines: string[] = []
  for await (const line of terminal) {
    if (line.trim()) lines.push(line.trim())
    else if (lines.length > 0) break
  }
  terminal.close()
  const text = lines.join('\n')
  writeFileSync(file, text)
  return text
}

export interface Tried {
  videoId: string
  trial: Trial
}
interface Series {
  /** In desktop/.dev, with "links" and "result" as endings. */
  name: string
  question: string
  pauseSeconds: number
  /** What is written down in the end. It never names a link. */
  describe: (tried: readonly Tried[]) => string
}

/** Tries links one after another, as slowly as a person would. */
export async function tryLinks(root: string, series: Series): Promise<void> {
  const data = join(root, '.dev')
  mkdirSync(data, { recursive: true })
  const linksFile = `${series.name}-links.txt`
  const resultFile = `${series.name}-result.txt`
  const text = await askForLinks(join(data, linksFile), series.question)
  const links = (text.match(/https?:\/\/\S+/g) ?? []).map(checkVideoLink)
  const programs = await developmentPrograms(root)
  const folder = mkdtempSync(join(tmpdir(), 'grabmux-trial-'))
  const tried: Tried[] = []
  let left = 0
  try {
    for (const [index, link] of links.entries()) {
      if (!link.ok) {
        left++
        continue
      }
      if (index > 0) await sleep(series.pauseSeconds * 1000)
      console.log(`Link ${index + 1} of ${links.length} ...`)
      const log = new JobLog(join(data, 'logs', `${series.name}-${Date.now()}.log`))
      const trial = await tryLink(programs, link, folder, log).finally(() => log.close())
      tried.push({ videoId: link.id, trial })
    }
  } finally {
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  }
  const result = [
    `Tried on ${new Date().toISOString().slice(0, 10)} with yt-dlp ${programs.ytDlp.version}`,
    series.describe(tried),
    ...(left > 0 ? [`${left} links are of a site that Grabmux does not know yet.`] : []),
  ].join('\n')
  writeFileSync(join(data, resultFile), result)
  console.log(`\n${result}\n\nThe files were deleted again. This text has no links, and is also in
desktop/.dev/${resultFile}. To use other links, delete desktop/.dev/${linksFile}.`)
}

export const main = (root: string): Promise<void> =>
  tryLinks(root, {
    name: 'trial',
    question: 'Paste your links, one on each line.',
    pauseSeconds: 5,
    describe: report,
  })
