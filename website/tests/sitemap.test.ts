import { expect, test } from 'vitest'
import { addressForSearch, dayOfChange, daysIn, sitemapOf } from '@/lib/sitemap'

const TODAY = '2027-01-05'
const page = (inside: string, head = '', around = '') =>
  `<html><head>${head}</head><body>${around}<main id="content" class="a">${inside}</main>${around}</body></html>`
const TEXT = '<h1>Help</h1><p>Press Download.</p>'
const online = { html: page(TEXT), day: '2026-12-26' }

test('a page keeps its day until its words change', () => {
  for (const same of [
    page(TEXT),
    page('<h1 class="big">Help</h1>\n  <p>Press <b>Download</b>.</p>'),
    page(TEXT, '<title>Other</title>', '<p>A new line in the footer</p>'),
    page(`<nav><a href="/help">Back</a></nav>${TEXT}`),
    page(`${TEXT}<p data-old-result="true">It is old.</p>`),
  ])
    expect(dayOfChange(same, online, TODAY)).toBe('2026-12-26')
  expect(dayOfChange(page('<h1>Help</h1><p>Press Save.</p>'), online, TODAY)).toBe(TODAY)
})

test('a new page has the day of today, and an unknown day is left out', () => {
  expect(dayOfChange(page(TEXT), { html: null }, TODAY)).toBe(TODAY)
  expect(dayOfChange(page(TEXT), { html: page(TEXT) }, TODAY)).toBeUndefined()
  // The website that is online did not answer.
  expect(dayOfChange(page(TEXT), undefined, TODAY)).toBeUndefined()
})

test('a page that names its own day is believed', () => {
  const legal = page(TEXT, '<script>{"dateModified":"2026-12-30"}</script>')
  expect(dayOfChange(legal, online, TODAY)).toBe('2026-12-30')
  expect(dayOfChange(legal, undefined, TODAY)).toBe('2026-12-30')
})

test('only pages that may be found are in the sitemap', () => {
  const link = '<link rel="canonical" href="https://a.b/help"/>'
  expect(addressForSearch(page(TEXT, link))).toBe('https://a.b/help')
  expect(addressForSearch(page(TEXT))).toBeUndefined()
  expect(
    addressForSearch(page(TEXT, `<meta name="robots" content="noindex, nofollow"/>${link}`)),
  ).toBeUndefined()
})

test('the sitemap can be read again', () => {
  const days = { 'https://a.b': '2026-12-26', 'https://a.b/help': undefined }
  const written = sitemapOf(Object.entries(days).map(([address, day]) => ({ address, day })))
  expect(Object.fromEntries(daysIn(written))).toEqual(days)
  // So did the one of Next.js, with a line for each part.
  expect(daysIn('<url>\n<loc>https://a.b</loc>\n<lastmod>2026-12-26</lastmod>\n</url>')).toEqual(
    new Map([['https://a.b', '2026-12-26']]),
  )
})
