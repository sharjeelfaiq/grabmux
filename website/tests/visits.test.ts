import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import PrivacyPage from '@/app/privacy/page'
import { allowVisits, visits, visitsId, type Hosting } from '@/lib/visits'
import { siteOf, whereFrom } from '@/script/visit-facts'

const hosting = JSON.parse(
  readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'),
) as Hosting
const policyOf = (from: Hosting, wanted: string) =>
  from.headers
    .filter(({ source }) => source === wanted)
    .flatMap(({ headers }) => headers)
    .find(({ key }) => key === 'Content-Security-Policy')?.value

test('the headers allow Google Analytics only while the website has an ID', () => {
  expect(allowVisits(hosting, visits.id !== null)).toEqual(hosting)
  const [on, off] = [allowVisits(hosting, true), allowVisits(hosting, false)]
  expect(allowVisits(on, false)).toEqual(off)
  expect(allowVisits(off, true)).toEqual(on)
  expect(JSON.stringify(off)).not.toContain('google')
  expect(policyOf(on, '/(.*)')).toContain(
    "script-src 'self' https://www.googletagmanager.com/gtag/;",
  )
  expect(policyOf(on, '/connect')).toBe(policyOf(hosting, '/connect'))
})

test('says on the privacy page that visits are counted, only where they are', () => {
  const page = renderToStaticMarkup(PrivacyPage())
  expect(page.includes('Google Analytics')).toBe(Boolean(visitsId))
  expect(page.includes('The website sets no cookies')).toBe(!visitsId)
})

test('keeps only the name of the website that led here', () => {
  expect(siteOf('https://www.google.com/search?q=private')).toBe('https://www.google.com/')
  expect(siteOf('https://old.reddit.com')).toBe('https://old.reddit.com/')
  expect(siteOf('android-app://com.reddit.frontpage/a')).toBe('android-app://com.reddit.frontpage/')
  expect(siteOf('')).toBe('')
})

test('keeps the name of a source in an address, and nothing else of it', () => {
  expect(whereFrom('?utm_source=chatgpt.com&q=private')).toBe('?utm_source=chatgpt.com')
  for (const other of ['', '?q=a', '?utm_source=', '?utm_source=https://youtu.be/dQw4w9WgXcQ']) {
    expect(whereFrom(other)).toBe('')
  }
})
