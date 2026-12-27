/**
 * Every build ends with this. It writes out/sitemap.xml from the finished pages, so a new page, a
 * removed one and a changed text appear there without anybody's help. The page that is online now is
 * the one to compare with. If it does not answer, its day is left out and the build goes on, because a
 * website that is down could otherwise not be repaired. From the same pages it writes out/llms.txt.
 */
import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { FEEDBACK_PAGE } from '../../shared/src/app-info.ts'
import { llmsOf } from '../src/lib/llms.ts'
import {
  addressForSearch,
  dayOfChange,
  daysIn,
  sitemapOf,
  type Online,
} from '../src/lib/sitemap.ts'

const out = path.join(import.meta.dirname, '../out')
const AT_ONCE = 8

/** Null if there is no such page, undefined if nobody knows. */
async function ask(address: string): Promise<string | null | undefined> {
  for (let i = 0; i < 3; i++) {
    const answer = await fetch(address, { signal: AbortSignal.timeout(10_000) }).catch(() => null)
    if (answer?.ok) return answer.text()
    if (answer?.status === 404) return null
  }
  return undefined
}

const pages: { address: string; html: string }[] = []
for (const entry of (await readdir(out, { recursive: true })).sort()) {
  if (!entry.endsWith('.html')) continue
  const html = await readFile(path.join(out, entry), 'utf8')
  const address = addressForSearch(html)
  if (address) pages.push({ address, html })
}
// The start page comes first, and then each page before those below it.
pages.sort((a, b) => (a.address < b.address ? -1 : 1))

const project = FEEDBACK_PAGE.slice(0, FEEDBACK_PAGE.indexOf('/issues/'))
// In a test version, every page is kept out of search, so there is nothing to name.
if (pages.length > 0) await writeFile(path.join(out, 'llms.txt'), llmsOf(pages, project))

// With saved releases the pages are made for a test and differ from those that are online.
const isTest = process.env.SAVED_RELEASES !== undefined
const sitemap =
  isTest || !pages[0] ? undefined : await ask(new URL('/sitemap.xml', pages[0].address).href)
const days = daysIn(sitemap ?? '')
const today = new Date().toISOString().slice(0, 10)

async function onlineNow(address: string): Promise<Online | undefined> {
  if (!sitemap) return undefined
  const html = await ask(address)
  return html === undefined ? undefined : { html, day: days.get(address) }
}

const entries: { address: string; day: string | undefined }[] = []
for (let i = 0; i < pages.length; i += AT_ONCE)
  entries.push(
    ...(await Promise.all(
      pages.slice(i, i + AT_ONCE).map(async ({ address, html }) => ({
        address,
        day: dayOfChange(html, await onlineNow(address), today),
      })),
    )),
  )
await writeFile(path.join(out, 'sitemap.xml'), sitemapOf(entries))
const count = (is: (day: string | undefined) => boolean) =>
  entries.filter(({ day }) => is(day)).length
console.log(
  `Sitemap: ${entries.length} pages, ${count((day) => day === today)} changed today, ${count((day) => !day)} without a day`,
)
