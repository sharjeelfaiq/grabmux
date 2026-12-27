/**
 * Run it after changing a text: `npm run page-dates`. It builds the pages, compares each text with
 * the one before, and gives those that changed the day of today in src/content/changed.json. The
 * sitemap says these days to search engines. tests/changed.spec.ts fails when it was forgotten.
 */
import { execSync } from 'node:child_process'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { COMPARED_RELEASES, textMark, type Changed } from '../src/lib/page-text.ts'

const website = path.join(import.meta.dirname, '..')
const file = path.join(website, 'src/content/changed.json')
execSync('npm run build', {
  cwd: website,
  stdio: ['ignore', 'ignore', 'inherit'],
  env: { ...process.env, SAVED_RELEASES: COMPARED_RELEASES },
})
const before = JSON.parse(await readFile(file, 'utf8')) as Changed
const today = new Date().toISOString().slice(0, 10)
const now: Changed = {}
const out = path.join(website, 'out')
for (const entry of (await readdir(out, { recursive: true })).sort()) {
  // The error page and the page for a camera are not in the sitemap.
  if (!entry.endsWith('.html') || /^(404|_not-found|connect)/.test(entry)) continue
  const address = `/${entry.replaceAll('\\', '/').replace(/(^index)?\.html$/, '')}`
  const text = textMark(await readFile(path.join(out, entry), 'utf8'))
  const old = before[address]
  now[address] = old?.text === text ? old : { day: today, text }
  if (now[address] !== old) console.log(`${address} changed`)
}
await writeFile(file, `${JSON.stringify(now, null, 2)}\n`)
console.log('Build the pages again before you try them, because these were made for a comparison.')
