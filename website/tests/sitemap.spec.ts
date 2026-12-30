import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { INDEX_NOW_FILE, INDEX_NOW_KEY } from '../src/lib/index-now'
import { addressForSearch, daysIn } from '../src/lib/sitemap'

const out = path.join(import.meta.dirname, '../out')
const read = (file: string) => readFileSync(path.join(out, file), 'utf8')

test('the sitemap has exactly the pages that may be found, and no wrong day', () => {
  const pages = readdirSync(out, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.html'))
    .map((file) => ({ address: addressForSearch(read(file)), html: read(file) }))
    .filter(({ address }) => address)
  const days = daysIn(read('sitemap.xml'))
  expect(pages.length).toBeGreaterThan(30)
  expect([...days.keys()].sort()).toEqual(pages.map(({ address }) => address).sort())

  // The versions that come next are made up, with a day that is still ahead.
  const { versions } = JSON.parse(
    readFileSync(path.join(import.meta.dirname, '../src/generated/releases.json'), 'utf8'),
  ) as { versions: { publishedAt: string }[] }
  const today = [new Date().toISOString(), ...versions.map(({ publishedAt }) => publishedAt)]
    .reduce((last, day) => (day > last ? day : last))
    .slice(0, 10)
  for (const { address, html } of pages) {
    const day = days.get(address!)
    if (day) expect(day <= today, address).toBe(true)
    const shown = /Last changed on <time dateTime="([\d-]+)"/.exec(html)?.[1]
    if (shown) expect(day, address).toBe(shown)
  }
})

test('the file for AI tools leads to pages that exist, and says what they say', async ({
  request,
}) => {
  const answer = await request.get('/llms.txt')
  expect(answer.headers()['content-type']).toContain('text/plain')
  const text = await answer.text()
  expect(text).toMatch(/^# Grabmux\n\n> Grabmux is a free, open-source app for /)
  const links = [...text.matchAll(/^- \[.+\]\((\S+)\): (.+)$/gm)]
  expect(links).toHaveLength(11)
  for (const [, address, description] of links.filter(([, address]) => !/github/.test(address!))) {
    const { pathname } = new URL(address!)
    const html = await (await request.get(pathname)).text()
    expect(addressForSearch(html)).toBe(address)
    const said = /<meta name="description" content="([^"]*)"/.exec(html)![1]!
    expect(said.replaceAll('&#x27;', "'").replaceAll('&amp;', '&')).toBe(description)
  }
})

test('the key for messages to search engines is on the website', () => {
  expect(read(INDEX_NOW_FILE)).toBe(INDEX_NOW_KEY)
})
