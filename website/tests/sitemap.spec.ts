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

  const today = new Date().toISOString().slice(0, 10)
  for (const { address, html } of pages) {
    const day = days.get(address!)
    if (day) expect(day <= today, address).toBe(true)
    const shown = /Last changed on <time dateTime="([\d-]+)"/.exec(html)?.[1]
    if (shown) expect(day, address).toBe(shown)
  }
})

test('the key for messages to search engines is on the website', () => {
  expect(read(INDEX_NOW_FILE)).toBe(INDEX_NOW_KEY)
})
