/**
 * The pages have nothing to press that needs a program, so the finished website ships none.
 * Next.js always adds its scripts to an export. This takes them out again, which lets
 * vercel.json forbid every script and makes the pages smaller.
 */
import { readdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

const out = path.join(import.meta.dirname, '../out')
const KEPT_TEXT = new Set(['robots.txt', 'Selawik-licence.txt', 'DINish-licence.txt'])
let pages = 0
for (const entry of await readdir(out, { recursive: true })) {
  const file = path.join(out, entry)
  if (entry.endsWith('.html')) {
    const html = await readFile(file, 'utf8')
    const clean = html
      // The description for search engines is data and stays.
      .replace(/<script\b(?![^>]*application\/ld\+json)[^>]*>[\s\S]*?<\/script>/g, '')
      .replace(/<link\b[^>]*\bas="script"[^>]*>/g, '')
    if (/<script(?![^>]*application\/ld\+json)/.test(clean))
      throw new Error(`${entry} has a script`)
    await writeFile(file, clean)
    pages++
  } else if (/\.(js|map|txt)$/.test(entry) && !KEPT_TEXT.has(entry)) {
    // The scripts, and the page data that only they read.
    await rm(file)
  }
}
console.log(`${pages} pages without scripts`)
