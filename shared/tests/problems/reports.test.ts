import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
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

const top = join(import.meta.dirname, '../../..')
const read = (file: string) => readFileSync(join(top, file), 'utf8')

it('is offered first and by its name wherever the apps offer the form on GitHub', () => {
  const screens = ['desktop/src', 'mobile/src'].flatMap((folder) =>
    readdirSync(join(top, folder), { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.tsx?$/.test(file))
      .map((file) => read(join(folder, file))),
  )
  const offers = screens.filter((code) => code.includes('openFeedback'))
  expect(offers).toHaveLength(2)
  for (const code of offers) {
    expect(code.indexOf('openReport')).toBeGreaterThan(-1)
    expect(code.indexOf('openReport')).toBeLessThan(code.indexOf('openFeedback'))
  }
  // The words and the addresses are written in one place only.
  const typed = /tally\.so|feedback form|Use GitHub instead|Give feedback/i
  expect(screens.filter((code) => typed.test(code))).toEqual([])
})

it('has the same addresses in the documents, with GitHub second', () => {
  for (const file of ['README.md', 'SECURITY.md', 'docs/reports.md']) {
    const text = read(file)
    const forms = text.match(/https:\/\/tally\.so\/r\/\w+/g)
    expect(new Set(forms), file).toEqual(new Set([REPORT_PAGE]))
  }
  for (const text of [read('README.md'), read('SECURITY.md')]) {
    expect(text).toContain(FEEDBACK_PAGE)
    expect(text.indexOf(REPORT_PAGE)).toBeLessThan(text.indexOf(FEEDBACK_PAGE))
  }
})
