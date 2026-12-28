import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'
import { FEEDBACK_PAGE } from '@shared/app-info'
import { SettingsStore } from '@shared/backend/database/settings'
import { openDatabase } from '../../../src/main/database/open-database'
import { testOptions } from '../../engine/backend-options'

afterEach(() => vi.doUnmock('@shared/app-info'))

/** The buttons beside a log and what they open, with this address in shared/src/app-info.ts. */
async function appWith(address: string) {
  vi.resetModules()
  vi.doMock('@shared/app-info', async (original) => ({
    ...(await original<object>()),
    REPORT_PAGE: address,
  }))
  const { LogButtons } = await import('@/features/problems/failure-message')
  const { Backend } = await import('@shared/backend/backend')
  const openPage = vi.fn(() => Promise.resolve())
  const unused = () => Promise.reject(new Error('Not used in this test'))
  const backend = new Backend({
    ...testOptions,
    openPage,
    programs: unused,
    settings: new SettingsStore(openDatabase(':memory:'), 'D:\\Videos'),
    logFolder: '',
    send: () => undefined,
  })
  return { text: renderToStaticMarkup(<LogButtons log="a.log" />), backend, openPage }
}

it('offers only the form on GitHub while there is no other one', async () => {
  const { text, backend, openPage } = await appWith('')
  expect(text).toContain('Open the feedback form')
  expect(text).not.toMatch(/Report a problem|Tally/)
  expect(await backend['report:open']()).toBe('There is no such form yet.')
  expect(openPage).not.toHaveBeenCalled()
})

it('offers the form without an account first, and opens it with nothing added', async () => {
  const form = 'https://tally.so/r/abc123'
  const { text, backend, openPage } = await appWith(form)
  expect(text.indexOf('Report a problem')).toBeGreaterThan(0)
  expect(text.indexOf('Report a problem')).toBeLessThan(text.indexOf('Use GitHub instead'))
  expect(text).toContain('Only the maker of Grabmux reads your answers.')
  expect(await backend['report:open']()).toBeNull()
  expect(await backend['feedback:open']()).toBeNull()
  expect(openPage.mock.calls).toEqual([[form], [FEEDBACK_PAGE]])
})
