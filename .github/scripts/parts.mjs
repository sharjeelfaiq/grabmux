// Finds out which parts of the repository a change has to be tested in. all-checks.yml runs it.
//   node parts.mjs <commit to compare with, or nothing to test every part>
// For each part it writes "<part>=true" or "false" and "<part>-key=<sum of all its files>".
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync } from 'node:fs'

/**
 * What the tests of each part depend on, as Git's patterns. The names are those of the jobs in
 * all-checks.yml. shared/ is in the desktop app, the Android app and the website.
 */
export const PARTS = {
  repository: [
    ':(glob)*.md',
    'docs',
    '.github',
    'package.json',
    'scripts',
    '.prettierrc.json',
    // The documents name files of all these, and a test finds a name that leads nowhere.
    'desktop',
    'mobile',
    'shared',
    'website',
  ],
  shared: [
    'shared',
    'notice.json',
    // The tests compare their tables and addresses with the code.
    'README.md',
    'SECURITY.md',
    'docs/code.md',
    'docs/design/README.md',
    'docs/in-step.md',
    'docs/licences.md',
    'docs/reliability.md',
    'docs/reports.md',
    'docs/requirements.md',
    'docs/security.md',
    // The limits for the code, and all code that they hold for or that uses it.
    'AGENTS.md',
    'desktop/electron.vite.config.ts',
    'desktop/scripts',
    'desktop/src',
    'desktop/tests',
    'mobile/app.config.ts',
    'mobile/index.ts',
    'mobile/modules',
    'mobile/scripts',
    'mobile/src',
    'mobile/tests',
    'website/src',
    'scripts',
    '.github/scripts',
    // The table of dangers names tests that have to exist.
    'website/tests',
    '.prettierrc.json',
    '.github/workflows/shared.yml',
  ],
  desktop: [
    'desktop',
    'shared',
    // The same FFmpeg test runs in both apps.
    'mobile/tests/device',
    'README.md',
    'LICENSE',
    'docs/reliability.md',
    '.prettierrc.json',
    '.github/workflows/checks.yml',
  ],
  installer: [
    '.github/workflows/installer.yml',
    'desktop/build',
    'desktop/command',
    'desktop/electron-builder.yml',
    'desktop/engines.json',
    'desktop/package-lock.json',
    'desktop/playwright.installer.config.ts',
    'desktop/src/main/app/app-updates.ts',
    'desktop/src/main/app/update-signature.ts',
    'desktop/scripts/test-update-keys.ts',
    'desktop/scripts/update-keys.ts',
    'desktop/src/main/database',
    'desktop/src/main/app/encrypted-files.ts',
    'desktop/src/preload',
    'desktop/tests/installer',
    'desktop/tests/update-server.ts',
    'shared/package-lock.json',
    'shared/src/backend/app/app-updates.ts',
    'shared/src/backend/database',
    'shared/src/backend/sign-in',
    'shared/tests',
  ],
  mobile: [
    'mobile',
    'shared',
    'desktop/src/renderer/src/styles.css',
    'LICENSE',
    '.prettierrc.json',
    '.github/workflows/android-checks.yml',
  ],
  website: [
    'website',
    'shared/src',
    'desktop/src/renderer/src/styles.css',
    'docs/design',
    'desktop/build/icon.ico',
    'desktop/engines.json',
    'mobile/engines.json',
    'mobile/release-notes.md',
    'notice.json',
    '.prettierrc.json',
    '.github/workflows/website.yml',
  ],
  winget: [
    ':(glob)desktop/scripts/winget*.ts',
    'desktop/tests/winget',
    'desktop/winget',
    '.github/workflows/winget.yml',
  ],
}

const git = (cwd, ...args) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64e6, stdio: 'pipe' })

/** Without a known commit to compare with, every part counts as changed. */
export function changedParts(cwd, base) {
  let known = false
  try {
    git(cwd, 'cat-file', '-e', `${base}^{commit}`)
    known = Boolean(base)
  } catch {
    // For example the zeros that GitHub sends for a new branch.
  }
  return Object.entries(PARTS).map(([name, paths]) => ({
    name,
    isChanged: !known || git(cwd, 'diff', '--name-only', base, 'HEAD', '--', ...paths) !== '',
    key: createHash('sha256')
      .update(git(cwd, 'ls-files', '-s', '--', ...paths))
      .digest('hex'),
  }))
}

/** The parts with a change since a commit, also one that is not committed yet. For scripts/check.mjs. */
export const touchedParts = (cwd, base) =>
  Object.entries(PARTS)
    .filter(([, paths]) =>
      [
        ['diff', '--name-only', base],
        ['ls-files', '--others', '--exclude-standard'],
      ].some((command) => git(cwd, ...command, '--', ...paths) !== ''),
    )
    .map(([name]) => name)

if (import.meta.main) {
  const lines = changedParts(process.cwd(), process.argv[2] ?? '').flatMap(
    ({ name, isChanged, key }) => [`${name}=${isChanged}`, `${name}-key=${key}`],
  )
  console.log(lines.join('\n'))
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, lines.join('\n') + '\n')
}
