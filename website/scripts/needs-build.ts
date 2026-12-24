/**
 * Vercel asks this before each build: status 1 builds, status 0 skips. Changes that touch only
 * the app are skipped, unless GitHub has a newer version than the website shows.
 */
import { execFileSync } from 'node:child_process'
import path from 'node:path'

const project = path.join(import.meta.dirname, '../..')
const USED = [
  'website',
  'desktop/src/shared',
  'desktop/src/renderer/src/styles.css',
  'docs/design',
  'desktop/build/icon.ico',
  'desktop/engines.json',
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
    const [page, latest] = await Promise.all([
      fetch('https://grabmux.app/download').then((answer) => answer.text()),
      fetch('https://api.github.com/repos/sharjeelfaiq/grabmux/releases/latest').then(
        (answer) => answer.json() as Promise<{ tag_name?: string }>,
      ),
    ])
    if (latest.tag_name && page.includes(`Grabmux-Setup-${latest.tag_name}.exe`)) return undefined
    return 'the website does not show the newest version'
  } catch {
    return 'the versions could not be compared'
  }
}

const why = reason() ?? (await newVersion())
console.log(why ? `Building, because ${why}.` : 'Skipped, because nothing of the website changed.')
process.exitCode = why ? 1 : 0
