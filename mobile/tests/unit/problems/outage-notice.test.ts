import { OutageNotice } from '@shared/backend/problems/outage-notice'
import { openDatabase } from '@/backend/open-database'
import { phone } from '../../native/engine'

const notice = {
  id: '2026-12-25-youtube',
  site: 'YouTube',
  fails: 'Many videos cannot be read.',
  since: '2026-12-25',
  until: '2027-01-08',
  fixedIn: { windows: '1.0.0', android: null as string | null, engine: null as string | null },
  failures: ['extraction'],
}
const file = (fixedIn: object = {}) =>
  JSON.stringify({
    version: 1,
    notice: { ...notice, fixedIn: { ...notice.fixedIn, ...fixedIn } },
  })

/** The rules are tested in desktop/tests/unit too. Here they run with the phone's database. */
const open = (text: string, status = 200, day = '2026-12-26') =>
  new OutageNotice({
    system: 'android',
    fetch: () => Promise.resolve(new Response(text, { status })),
    database: openDatabase('outage.db', phone.root),
    version: '1.0.0',
    engine: () => Promise.resolve('2026.12.12'),
    now: () => new Date(day),
  })

it('shows a new notice, and does not take the fix for Windows for its own', async () => {
  expect(await open(file()).get()).toMatchObject({ fails: notice.fails, fix: null })
})

it.each([
  ['old', file(), 200, '2027-01-09'],
  ['fixed in this version', file({ android: '1.0.0' }), 200, undefined],
  ['fixed in this engine', file({ engine: '2026.12.12' }), 200, undefined],
  ['damaged', file().slice(0, 100), 200, undefined],
  ['missing', '404: Not Found', 404, undefined],
])('is silent when the notice is %s', async (_name, text, status, day) => {
  expect(await open(text, status, day).get()).toBeNull()
})

it('remembers on the phone what was closed', async () => {
  const first = open(file())
  first.close(notice.id)
  expect(await first.get()).toMatchObject({ isClosed: true })
  expect(await open(file()).get()).toMatchObject({ isClosed: true })
})
