import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, test, vi } from 'vitest'

const FORM = 'https://tally.so/r/abc123'
const GITHUB = 'https://github.com/sharjeelfaiq/grabmux/issues/new?template=feedback.yml'

afterEach(() => vi.doUnmock('@app/app-info'))

/** The pages that name a form, as they are with this address in shared/src/app-info.ts. */
async function pages(address: string) {
  vi.resetModules()
  vi.doMock('@app/app-info', async (original) => ({
    ...(await original<object>()),
    REPORT_PAGE: address,
  }))
  const text = (page: ReactElement) => renderToStaticMarkup(page)
  const { default: Help } = await import('@/app/docs/report-a-problem/page')
  const { default: Privacy } = await import('@/app/privacy/page')
  const { default: Problem } = await import('@/app/help/[problem]/page')
  const { AndroidDownload } = await import('@/components/android-download')
  const { PROBLEMS } = await import('@/content/problems')
  const all = await Promise.all(
    PROBLEMS.map((problem) => Problem({ params: Promise.resolve({ problem }) })),
  )
  const app = {
    version: '1.0.0',
    publishedAt: '2026-12-26',
    page: 'https://a.b',
    name: 'grabmux.apk',
    url: 'https://a.b/grabmux.apk',
    bytes: 1,
    sha256: 'a',
  }
  return {
    help: text(<Help />),
    privacy: text(<Privacy />),
    problem: text(all[PROBLEMS.indexOf('unknown')]!),
    problems: all.map(text),
    android: text(<AndroidDownload app={app} />),
  }
}

test('offers only the form on GitHub while there is no other one', async () => {
  const { help, privacy, problem, problems, android } = await pages('')
  for (const text of [help, privacy, android, ...problems])
    expect(text).not.toMatch(/tally|our form/i)
  for (const text of [help, problem, android]) {
    expect(text).toContain('It needs a free GitHub account, and what you write there is public.')
  }
  expect(privacy).toContain('What you write in the feedback form is public.')
})

test('offers the form without an account first, once it has an address', async () => {
  const { help, privacy, problem, problems, android } = await pages(FORM)
  for (const text of [help, android, ...problems]) {
    expect(text).toContain('It needs no account. Only the maker of Grabmux reads your answers.')
    expect(text.indexOf(`href="${FORM}"`)).toBeLessThan(text.indexOf(`href="${GITHUB}"`))
  }
  expect(privacy).toContain('deleted after 12 months at the latest')
  expect(privacy).toContain('What you write in that form is public.')
  // Nothing about the reader or the problem is added to the address.
  const addresses = [help, privacy, problem].join().match(/https:\/\/tally\.so\/r\/[^"]*/g)
  expect(new Set(addresses)).toEqual(new Set([FORM]))
})

test('calls both forms the same everywhere, and no page names only the one on GitHub', async () => {
  const { help, problems, android } = await pages(FORM)
  const { reportWords } = await import('@app/facts/problems/reports')
  for (const text of [help, ...problems]) {
    const footer = text.slice(text.indexOf('<footer'))
    expect(footer).toContain(`>${reportWords.report}</a>`)
    expect(footer).toContain(`>${reportWords.github}</a>`)
  }
  // Names that the apps had before the form without an account.
  for (const text of [help, android, ...problems]) {
    expect(text).not.toMatch(/feedback form|Feedback on GitHub|Give feedback/i)
  }
  const src = path.join(import.meta.dirname, '../src')
  const alone = globSync('**/*.{ts,tsx}', { cwd: src }).filter((file) => {
    const code = readFileSync(path.join(src, file), 'utf8')
    return code.includes('FEEDBACK_PAGE') && !code.includes('REPORT_PAGE')
  })
  expect(alone).toEqual([])
})
