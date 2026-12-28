import { expect, it } from 'vitest'
import { changeNotice } from '../../../scripts/notice'

const now = new Date('2026-12-25T06:30:00Z')
const text = 'Many videos cannot be read.'
const written = changeNotice(null, [text], now)

it('writes a notice with the usual values', () => {
  expect(written).toEqual({
    id: '2026-12-25-0630-youtube',
    site: 'YouTube',
    fails: text,
    since: '2026-12-25',
    until: '2027-01-08',
    fixedIn: { windows: null, android: null, engine: null },
    failures: ['extraction', 'refused'],
  })
})

it('says later that a fix is out, and keeps the rest', () => {
  const fixes = ['--fixed', 'windows=1.5.1', '--fixed', 'android=1.0.1']
  expect(changeNotice(written, fixes, now)).toEqual({
    ...written,
    fixedIn: { windows: '1.5.1', android: '1.0.1', engine: null },
  })
})

it('removes it', () => expect(changeNotice(written, ['--end'], now)).toBeNull())

it.each([
  ['nothing', []],
  ['two sentences', [text, text]],
  ['two orders', [text, '--end']],
  ['an address', ['See www.example.com']],
  ['a sentence that is too long', ['a'.repeat(201)]],
  ['no real number of days', [text, '--days', 'many']],
  ['too many days', [text, '--days', '61']],
  ['an unknown failure', [text, '--failures', 'extraktion']],
  ['a fix for something else', ['--fixed', 'mac=1.0.0']],
  ['a fix that is no version', ['--fixed', 'engine=soon']],
])('refuses %s', (_name, args) => expect(() => changeNotice(written, args, now)).toThrow())

it('refuses a fix without a notice', () => {
  expect(() => changeNotice(null, ['--fixed', 'engine=2026.12.30'], now)).toThrow('no notice')
})
