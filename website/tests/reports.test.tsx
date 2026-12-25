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
  const { default: Help } = await import('@/app/help/page')
  const { default: Privacy } = await import('@/app/privacy/page')
  const { default: Problem } = await import('@/app/help/[problem]/page')
  const problem = await Problem({ params: Promise.resolve({ problem: 'unknown' }) })
  return { help: text(<Help />), privacy: text(<Privacy />), problem: text(problem) }
}

test('offers only the form on GitHub while there is no other one', async () => {
  const { help, privacy, problem } = await pages('')
  for (const text of [help, privacy, problem]) expect(text).not.toMatch(/tally/i)
  for (const text of [help, problem]) {
    expect(text).toContain('It needs a free GitHub account, and what you write there is public.')
  }
  expect(privacy).toContain('What you write in the feedback form is public.')
})

test('offers the form without an account first, once it has an address', async () => {
  const { help, privacy, problem } = await pages(FORM)
  for (const text of [help, problem]) {
    expect(text).toContain('It needs no account. Only the maker of Grabmux reads your answers.')
    expect(text.indexOf(`href="${FORM}"`)).toBeLessThan(text.indexOf(`href="${GITHUB}"`))
  }
  expect(privacy).toContain('deleted after 12 months at the latest')
  expect(privacy).toContain('What you write in that form is public.')
  // Nothing about the reader or the problem is added to the address.
  const addresses = [help, privacy, problem].join().match(/https:\/\/tally\.so\/r\/[^"]*/g)
  expect(new Set(addresses)).toEqual(new Set([FORM]))
})
