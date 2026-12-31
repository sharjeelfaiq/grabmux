/**
 * Vercel asks this before each build: status 1 builds, status 0 skips. Changes that touch only
 * the apps are skipped, unless GitHub has a newer version of one of them than the website shows, or
 * a page says something that is no longer true today.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { isOldResult } from '../../shared/src/facts/engines/age.ts'
import { isOldCount } from '../src/lib/downloads.ts'
import { readReleases } from '../src/lib/releases.ts'

const project = path.join(import.meta.dirname, '../..')
const USED = [
  'website',
  'notice.json',
  'shared/src',
  'shared/fonts',
  'desktop/src/renderer/src/styles.css',
  'docs/design',
  'desktop/build/icon.ico',
  'desktop/engines.json',
  'mobile/engines.json',
]

function reason(): string | undefined {
  const before = process.env.VERCEL_GIT_PREVIOUS_SHA
  if (!before) return 'there is no earlier build to compare with'
  try {
    execFileSync('git', ['diff', '--quiet', before, 'HEAD', '--', ...USED], { cwd: project })
  } catch {
    return 'a file of the website changed, or the earlier commit is unknown'
  }
  return undefined
}

/** The pages of the website are finished files, so a notice that has ended is still on them. */
function oldNotice(page: string): string | undefined {
  const { notice } = JSON.parse(readFileSync(path.join(project, 'notice.json'), 'utf8')) as {
    notice: { until: string } | null
  }
  const today = new Date().toISOString().slice(0, 10)
  const isShown = page.includes('data-notice=')
  return isShown && !(notice && notice.until >= today) ? 'the notice has ended' : undefined
}

/** The same for a test result that has become old. */
function oldResult(page: string, apps: string[]): string | undefined {
  const file = path.join(import.meta.dirname, '../src/content/reliability.json')
  const results = JSON.parse(readFileSync(file, 'utf8')) as { app: string; date: string }[]
  const latest = apps.map((name) => results.find(({ app }) => app === name))
  const old = latest.filter((result) => result && isOldResult(result.date, new Date()))
  const marked = page.split('data-old-result').length - 1
  return old.length > marked ? 'a test result has become old' : undefined
}

async function newVersion(): Promise<string | undefined> {
  try {
    const releases = 'https://api.github.com/repos/sharjeelfaiq/grabmux/releases'
    const ask = (address: string) => fetch(address).then((answer) => answer.json() as unknown)
    const read = (address: string) => fetch(address).then((answer) => answer.text())
    const [page, results, home, latest, all] = await Promise.all([
      read('https://grabmux.app/download'),
      read('https://grabmux.app/reliability'),
      read('https://grabmux.app/'),
      ask(`${releases}/latest`),
      ask(`${releases}?per_page=100`),
    ])
    const { newest, android, downloads } = readReleases({ latest, all })
    if ([newest, android].every((file) => !file || page.includes(file.name))) {
      return (
        oldNotice(page) ??
        oldResult(results, android ? ['Windows', 'Android'] : ['Windows']) ??
        (isOldCount(home, downloads, new Date()) ? 'the number of downloads is old' : undefined)
      )
    }
    return 'the website does not show the newest version for Windows or for Android'
  } catch {
    return 'the versions could not be compared'
  }
}

const why = reason() ?? (await newVersion())
console.log(why ? `Building, because ${why}.` : 'Skipped, because nothing of the website changed.')
process.exitCode = why ? 1 : 0
