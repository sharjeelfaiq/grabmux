/**
 * Vercel asks this before each build: status 1 builds, status 0 skips. Changes that touch only
 * the apps are skipped, unless GitHub has a newer version of one of them than the website shows.
 */
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { readReleases } from '../src/lib/releases.ts'

const project = path.join(import.meta.dirname, '../..')
const USED = [
  'website',
  'shared/src',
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

async function newVersion(): Promise<string | undefined> {
  try {
    const releases = 'https://api.github.com/repos/sharjeelfaiq/grabmux/releases'
    const ask = (address: string) => fetch(address).then((answer) => answer.json() as unknown)
    const [page, latest, all] = await Promise.all([
      fetch('https://grabmux.app/download').then((answer) => answer.text()),
      ask(`${releases}/latest`),
      ask(`${releases}?per_page=100`),
    ])
    const { newest, android } = readReleases({ latest, all })
    if ([newest, android].every((file) => !file || page.includes(file.name))) return undefined
    return 'the website does not show the newest version for Windows or for Android'
  } catch {
    return 'the versions could not be compared'
  }
}

const why = reason() ?? (await newVersion())
console.log(why ? `Building, because ${why}.` : 'Skipped, because nothing of the website changed.')
process.exitCode = why ? 1 : 0
