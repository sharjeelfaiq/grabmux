import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, test, vi } from 'vitest'
import { Asking } from '@shared/backend/send/asking'
import { LineError, type Line } from '@shared/backend/send/line'
import { NO_LINK, Problem, PROBLEMS } from '@shared/backend/send/problems'
import { SEND_LOST } from '@shared/facts/send/send-texts'
import { closeAll, connectBoth, film, opened, type phone } from './phones'
import { badRadio, DIRECT, HOME, maker, NETWORK, reader } from './radio'
import { bothOf, device, until } from './two-devices'

// The connection breaks in the middle of a file. The radio is played, see radio.ts.

afterEach(closeAll)

const MOVED = '192.168.49.23'
const nobody = {} as Line
const content = randomBytes(3_000_000)
const LINK = `grabmux://connect/192.168.1.66/47653/${'e'.repeat(64)}`

/** Lets so much time pass at once. */
function wait(ms: number) {
  const later = Date.now() + ms
  vi.spyOn(Date, 'now').mockImplementation(() => later)
}

/** The first phone sends a film, and the connection breaks in the middle of it. */
async function broken(second: ReturnType<typeof reader>, first = maker()) {
  await connectBoth(first, second, [first.save(film, 'a.mp4', content)])
  second.radio.cutAt = 1_000_000
  await second.says('ask', true)
  await until(() => second.radio.cutAt === Infinity)
  return first
}
const problems = ({ states }: ReturnType<typeof phone>) =>
  new Set(states.map(({ problem }) => problem))

test.each(['get', 'send'])(
  'joins again after a break and goes on where it ended: the one that reads the code %ss',
  async (what) => {
    const first = maker()
    let host = DIRECT
    const second = reader(() => {
      // The first phone has made its network again, and has another address in it.
      if (second.radio.joined.length > 1) second.radio.host = host = MOVED
      return Promise.resolve({ host, note: null })
    })
    const [from, to] = what === 'get' ? [first, second] : [second, first]
    const ids = [from.save(film, 'a.mp4', content)]
    await (what === 'get' ? connectBoth(first, second, ids) : connectBoth(first, second, [], ids))
    second.radio.cutAt = 1_000_000
    await to.says('ask', true)
    await Promise.all([first.reaches('done'), second.reaches('done')])
    expect(readFileSync(join(to.saveFolder, 'a.mp4')).equals(content)).toBe(true)
    // The same network, and not the whole file twice.
    expect(second.radio.joined).toEqual([NETWORK, NETWORK])
    expect(second.radio.bytes).toBeLessThan(2 * content.length)
    expect(new Set(second.radio.called)).toEqual(new Set([DIRECT, MOVED]))
    expect(problems(second)).toContain(SEND_LOST)
    expect(second.now().problem).toBeNull()
    expect(second.radio.isIn).toBe(false)
  },
)

test('joins nothing again if the Wi-Fi was the way', async () => {
  const second = badRadio(NO_LINK.refused)
  const first = await broken(second, maker([HOME]))
  await Promise.all([first.reaches('done'), second.reaches('done')])
  expect(second.radio.joined).toHaveLength(1)
  expect(readFileSync(join(second.saveFolder, 'a.mp4')).equals(content)).toBe(true)
})

/** Joins once, and then never again for this reason. */
const lonely = (reason: string) => {
  const second = reader(() =>
    second.radio.joined.length > 1
      ? Promise.reject(new Problem(reason))
      : Promise.resolve({ host: DIRECT, note: null }),
  )
  return second
}

test.each([
  ['far', NO_LINK.far, 50, 61],
  ['put away', NO_LINK.away, 80, 91],
])(
  'says what to do while the phone is %s, and gives up after a while',
  async (_, reason, seconds, over) => {
    const second = lonely(reason)
    await broken(second)
    const tries = () => second.radio.joined.length
    await until(() => tries() > 3)
    expect(second.now()).toMatchObject({ step: 'moving', problem: NO_LINK.away })
    const start = Date.now()
    wait(seconds * 1000)
    const before = tries()
    await until(() => tries() > before + 2)
    expect(second.now().step).toBe('moving')
    wait(start + over * 1000 - Date.now())
    await second.reaches('failed')
    expect(second.now().problem).toBe(PROBLEMS.lost)
    expect(second.radio.isIn).toBe(false)
  },
)

test('asks nobody outside a home network after joining again', async () => {
  const second = reader(() =>
    Promise.resolve({ host: second.radio.joined.length > 1 ? '8.8.8.8' : DIRECT, note: null }),
  )
  await broken(second)
  await until(() => second.radio.joined.length > 3)
  expect(second.radio.called).not.toContain('8.8.8.8')
  expect(second.now()).toMatchObject({ step: 'moving', problem: SEND_LOST })
})

test('joins again only if there was no answer, and not if the other phone is still busy', async () => {
  const asking = new Asking(
    nobody,
    () => Promise.resolve(),
    () => undefined,
  )
  asking.heard()
  asking.place = { host: DIRECT, port: 1, pin: 'a' }
  const again = vi.fn(() => Promise.resolve({ host: MOVED, port: 1, pin: 'a' }))
  asking.again = again
  const once = (status: number | null) =>
    vi.fn().mockRejectedValueOnce(new LineError(status)).mockResolvedValue('good')
  expect(await asking.lasting(0, once(409))).toBe('good')
  expect(again).not.toHaveBeenCalled()
  expect(await asking.lasting(0, once(null))).toBe('good')
  expect(again).toHaveBeenCalledTimes(1)
})

test('ends a try to join again when the user closes it', async () => {
  let end!: () => void
  const second = reader(() =>
    second.radio.joined.length > 1
      ? new Promise((done) => (end = () => done({ host: DIRECT, note: null })))
      : Promise.resolve({ host: DIRECT, note: null }),
  )
  await broken(second)
  await until(() => second.radio.joined.length > 1)
  await second.side.close()
  const called = second.radio.called.length
  end()
  await new Promise((done) => setTimeout(done, 50))
  // The network is there in the same moment, and is left at once.
  expect(second.radio).toMatchObject({ isIn: false })
  expect(second.radio.called).toHaveLength(called)
  expect(second.now().step).toBe('closed')
  expect(existsSync(join(second.saveFolder, '.grabmux-received'))).toBe(false)
})

test('a phone that shows the code reads another one as soon as the first one is silent', async () => {
  const first = await broken(lonely(NO_LINK.far))
  expect(await first.side.open({ ids: [], address: LINK })).toMatchObject({ step: 'moving' })
  wait(16_000)
  expect(await first.side.open({ ids: [], address: LINK })).toMatchObject({
    ...{ step: 'connect', device: '192.168.1.66' },
  })
})

test('removes the half of a file that an earlier start has left behind', async () => {
  const own = device('First')
  const old = join(own.saveFolder, '.grabmux-received')
  mkdirSync(old)
  writeFileSync(join(old, '0-0'), 'half')
  const side = bothOf(own)
  opened.push(side)
  // Whatever is opened at once waits for it.
  expect(await side.open({ ids: [], shows: true })).toMatchObject({ step: 'code' })
  expect(existsSync(old)).toBe(false)
})
