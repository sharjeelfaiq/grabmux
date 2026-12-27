import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import changed from '../src/content/changed.json' with { type: 'json' }
import { INDEX_NOW_FILE, INDEX_NOW_KEY } from '../src/lib/index-now'
import { COMPARED_RELEASES, textMark, type Changed } from '../src/lib/page-text'

const out = path.join(import.meta.dirname, '../out')
const days = changed as Changed
const sitemap = readFileSync(path.join(out, 'sitemap.xml'), 'utf8')

test('a changed text has a new day in the sitemap', () => {
  test.skip(process.env.SAVED_RELEASES !== COMPARED_RELEASES, 'The days belong to other releases')
  const forgotten = Object.entries(days).filter(([address, { text }]) => {
    const file = address === '/' ? 'index.html' : `${address.slice(1)}.html`
    return textMark(readFileSync(path.join(out, file), 'utf8')) !== text
  })
  expect(
    forgotten.map(([address]) => address),
    'Run "npm run page-dates". For a legal page, change LEGAL_CHANGED too',
  ).toEqual([])
})

test('the key for messages to search engines is on the website', () => {
  expect(readFileSync(path.join(out, INDEX_NOW_FILE), 'utf8')).toBe(INDEX_NOW_KEY)
})

test('the sitemap says for every page when it changed, and never a day to come', () => {
  const entries = [
    ...sitemap.matchAll(/<loc>(.*?)<\/loc>\s*<lastmod>(\d{4}-\d\d-\d\d)<\/lastmod>/g),
  ]
  expect(entries.length).toBe(sitemap.split('<loc>').length - 1)
  const today = new Date().toISOString().slice(0, 10)
  for (const [, address, day] of entries) {
    // The saved releases have made-up days.
    if (!process.env.SAVED_RELEASES) expect(day! <= today, address).toBe(true)
    // A release can bring a later day than our last change of the text, and never an earlier one.
    const ours = days[address!.slice('https://grabmux.app'.length) || '/']
    expect(ours && day! >= ours.day, address).toBe(true)
  }
})
