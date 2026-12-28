import { afterEach, expect, it, vi } from 'vitest'
import { FEEDBACK_PAGE, REPORT_PAGE } from '@shared/app-info'

afterEach(() => vi.doUnmock('../../src/app-info'))

it('has two fixed addresses, and one of them may still be missing', async () => {
  const { REPORT_PAGE_FORM } = await import('@shared/facts/problems/reports')
  expect(FEEDBACK_PAGE).toMatch(/^https:\/\/github\.com\/[^?]+\?template=feedback\.yml$/)
  // Another service needs other texts, see docs/reports.md.
  if (REPORT_PAGE) expect(REPORT_PAGE).toMatch(REPORT_PAGE_FORM)
})

const wordsWith = async (address: string) => {
  vi.resetModules()
  vi.doMock('../../src/app-info', () => ({ REPORT_PAGE: address }))
  return (await import('@shared/facts/problems/reports')).reportWords
}

it('speaks only of GitHub while there is no other form', async () => {
  const words = await wordsWith('')
  expect(words).toMatchObject({ report: null, github: 'Open the feedback form' })
  expect(JSON.stringify(words)).not.toContain('Tally')
})

it('says of the other form who reads it, where it is kept and for how long', async () => {
  const words = await wordsWith('https://tally.so/r/abc123')
  expect(words.report).toBe('Report a problem')
  for (const text of [words.inSettings, words.besideLog]) {
    expect(text).toContain('needs no account')
    expect(text).toContain('Only the maker of Grabmux reads your answers.')
    expect(text).toContain('in Europe. They are deleted after 12 months')
    expect(text).toMatch(/[Rr]ead (it|a log) (first|before)/)
  }
})
