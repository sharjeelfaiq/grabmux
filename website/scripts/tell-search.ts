/**
 * Tells Bing and the other search engines of IndexNow which pages have changed (GM-417). Google does
 * not take part. `.github/workflows/tell-search.yml` runs it once a day.
 *
 *   node scripts/tell-search.ts <the sitemap that was sent last> [--try]
 *
 * It compares that file with the sitemap that is online now, and writes the new one into it when the
 * message has arrived. Without the file, all pages are new. With --try it only says what it would send.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { INDEX_NOW_FILE, INDEX_NOW_KEY } from '../src/lib/index-now.ts'
import { changedPages } from '../src/lib/sitemap-changes.ts'

const WEBSITE = 'https://grabmux.app'
const [file, isTrial] = [process.argv[2], process.argv.includes('--try')]
if (!file) throw new Error('Say in which file the last sitemap is')

const ask = async (path: string) => {
  const answer = await fetch(`${WEBSITE}/${path}`)
  if (!answer.ok) throw new Error(`${path} answered with status ${answer.status}`)
  return answer.text()
}
const sitemap = await ask('sitemap.xml')
const before = await readFile(file, 'utf8').catch(() => '')
const urlList = changedPages(before, sitemap)
console.log(urlList.length ? `Changed:\n${urlList.join('\n')}` : 'No page has changed.')

if (urlList.length > 0 && !isTrial) {
  if ((await ask(INDEX_NOW_FILE)).trim() !== INDEX_NOW_KEY) throw new Error('The key is not online')
  const answer = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: new URL(WEBSITE).host, key: INDEX_NOW_KEY, urlList }),
  })
  // 202: the message is there, and the key is still being read.
  if (![200, 202].includes(answer.status))
    throw new Error(`IndexNow answered with status ${answer.status}: ${await answer.text()}`)
  console.log(`IndexNow answered with status ${answer.status}.`)
}
if (!isTrial) await writeFile(file, sitemap)
