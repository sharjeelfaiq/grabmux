// Adds a finished reliability test to the page /reliability of the website. docs/reliability.md
// explains it. Only numbers, versions and kinds of failure leave this PC.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { FAILURES } from '@shared/facts/problems/failures'
import {
  addResult,
  resultSchema,
  resultsSchema,
  triedOf,
  type TestResult,
} from '@shared/facts/engines/result'
import {
  FACTS_FILE,
  readList,
  RESULTS_FILE,
  type Results,
  type TestFacts,
  type TestVideo,
} from './reliability'

const USAGE = `Usage, in desktop/:
  npm run reliability-page        adds the test that "npm run reliability" has just finished
  npm run reliability-page -- --android 1.0.0 --engine 2026.12.12 --date 2026-12-28 --saved 48
      adds a test that was made by hand on a phone. More, where it fits:
      --failed network=1 --failed extraction=1    kinds: ${Object.keys(FAILURES).join(', ')}, other
      --lower 3            saved with a lower resolution, because YouTube had no higher one
      --signed-in          with a YouTube sign-in
      --mobile-data        without Wi-Fi
      --stopped bot-check  ended early: bot-check, rate-limit or other
      --planned 50`

type Failures = TestResult['failures']

/** The reason in the saved results starts with the kind. What follows can name a video. */
function kindOf(reason: string): Failures[number]['kind'] {
  const kind = /^[a-z-]+/.exec(reason)?.[0] ?? ''
  return kind in FAILURES ? (kind as keyof typeof FAILURES) : 'other'
}

/** Only for the videos of the present list. */
export function countResults(
  videos: readonly TestVideo[],
  results: Results,
  facts: TestFacts,
): TestResult {
  const failures = new Map<Failures[number]['kind'], number>()
  let saved = 0
  let savedLower = 0
  for (const { id, quality } of videos) {
    const outcome = results[id]
    if (outcome?.result === 'passed') {
      saved++
      const [, width, height] = /(\d+)x(\d+)/.exec(outcome.file) ?? []
      const resolution = Math.min(Number(width), Number(height))
      if (quality.kind === 'resolution' && resolution < quality.resolution) savedLower++
    } else if (outcome?.result === 'failed') {
      const kind = kindOf(outcome.reason)
      failures.set(kind, (failures.get(kind) ?? 0) + 1)
    }
  }
  const { appVersion, engineVersion, signedIn, date, stopped } = facts
  return resultSchema.parse({
    app: 'Windows',
    date,
    appVersion,
    engineVersion,
    connection: 'home',
    signedIn,
    planned: videos.length,
    saved,
    savedLower,
    failures: [...failures].map(([kind, count]) => ({ kind, count })),
    stopped,
  })
}

/** For a phone, where the owner counts. */
export function readByHand(args: readonly string[]): TestResult {
  const { values } = parseArgs({
    args: [...args],
    options: {
      android: { type: 'string' },
      engine: { type: 'string' },
      date: { type: 'string' },
      planned: { type: 'string', default: '50' },
      saved: { type: 'string' },
      lower: { type: 'string', default: '0' },
      failed: { type: 'string', multiple: true, default: [] },
      stopped: { type: 'string' },
      'signed-in': { type: 'boolean', default: false },
      'mobile-data': { type: 'boolean', default: false },
    },
  })
  return resultSchema.parse({
    app: 'Android',
    date: values.date,
    appVersion: values.android,
    engineVersion: values.engine,
    connection: values['mobile-data'] ? 'mobile' : 'home',
    signedIn: values['signed-in'],
    planned: Number(values.planned),
    saved: Number(values.saved),
    savedLower: Number(values.lower),
    failures: values.failed.map((failure) => {
      const [kind, count] = failure.split('=')
      return { kind, count: Number(count) }
    }),
    stopped: values.stopped ?? null,
  })
}

export function main(root: string, args: string[]): void {
  const page = join(root, '../website/src/content/reliability.json')
  const read = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'))
  try {
    const result =
      args.length > 0
        ? readByHand(args)
        : countResults(
            readList(readFileSync(join(root, '../docs/reliability.md'), 'utf8')),
            read(join(root, '.dev', RESULTS_FILE)) as Results,
            read(join(root, '.dev', FACTS_FILE)) as TestFacts,
          )
    const results = addResult(resultsSchema.parse(read(page)), result)
    writeFileSync(page, `${JSON.stringify(results, null, 2)}\n`)
    console.log(JSON.stringify(result, null, 2))
    console.log(`\n${result.saved} of ${triedOf(result)} videos were saved.`)
    console.log('Read this, then bring website/src/content/reliability.json to main.')
  } catch (error) {
    console.error(`Nothing was changed. ${error instanceof Error ? error.message : String(error)}`)
    console.error(`\n${USAGE}`)
    process.exitCode = 1
  }
}
