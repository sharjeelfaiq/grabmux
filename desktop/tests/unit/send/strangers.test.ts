import { randomBytes } from 'node:crypto'
import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { connect as connectPlain, type Socket } from 'node:net'
import { connect } from 'node:tls'
import { afterEach, expect, test, vi } from 'vitest'
import { LineError, type Place } from '@shared/backend/send/line'
import { promiseOf, type Offered } from '@shared/backend/send/wire'
import { isAtHome, targetIn } from '@shared/send-address'
import type { PcSide } from '@shared/backend/send/pc-side'
import * as saving from '@platform/saving'
import { newIdentity } from '../../../src/main/send/certificate'
import { device, HERE, nodeLine, pair, pcOf, phoneOf, sha, until } from './two-devices'

// A third device in the same network, which says whatever it likes.

const open: { close: () => Promise<void> }[] = []
afterEach(async () => {
  vi.restoreAllMocks()
  for (const side of open.splice(0)) await side.close()
})

async function start(name = 'PC') {
  const pc = device(name)
  const id = pc.save('youtube:aaaaaaaaaaa', 'a.mp4', 'a video of the user')
  const there = pcOf(pc)
  open.push(there)
  const { address } = await there.open({ ids: [id] })
  const { port, pin } = targetIn(address!)!
  return { pc, there, to: { host: HERE, port, pin } satisfies Place }
}

const status = (work: Promise<unknown>) =>
  work.then(
    () => 200,
    (error: unknown) => (error instanceof LineError ? error.status : error),
  )

const video = (name: string, bytes: number): Offered => ({
  ...{ videoId: 'youtube:bbbbbbbbbbb', title: 'Clip', quality: { kind: 'compatible' } },
  ...{ durationSeconds: 1, files: [{ title: 'Clip', name, bytes }], picture: null },
})
const hello = (isKnown = false) =>
  JSON.stringify({ version: 1, name: 'Someone\u202e\n<b>', isKnown })

/** A device that the user has paired, and that then does what it wants. */
async function paired(side: PcSide, to: Place) {
  const identity = newIdentity()
  const line = nodeLine(identity)
  const call = async (name: string, input: unknown) =>
    JSON.parse(await line.call(to, name, JSON.stringify(input))) as Record<string, unknown>
  await line.call(to, 'hello', hello())
  const number = 'b'.repeat(64)
  await call('pair-begin', { promise: await promiseOf(number) })
  await call('pair-open', { number })
  side.answer(true)
  await until(() => side.state.step === 'wait')
  expect(await call('pair-answer', { yes: true })).toEqual({ state: 'yes' })
  return { line, call }
}

test('answers a device that is not paired with nothing but the question', async () => {
  const { there, to, pc } = await start()
  const line = nodeLine(newIdentity())
  // Without a word before, nothing is known about it.
  expect(await status(line.call(to, 'offer', '{"items":[]}'))).toBe(403)
  // It says that it is paired.
  expect(JSON.parse(await line.call(to, 'hello', hello(true)))).toMatchObject({ isPaired: false })
  const place = '{"item":0,"file":0}'
  const calls = [
    ...[line.call(to, 'offer', '{"items":[]}'), line.call(to, 'wanted', '{}')],
    ...[line.call(to, 'have', place), line.call(to, 'sum', place)],
    ...[line.call(to, 'finish', '{"item":0,"sums":[]}'), line.call(to, 'saved', '{"item":0}')],
  ]
  expect(await Promise.all(calls.map(status))).toEqual([403, 403, 403, 403, 403, 403])
  const moved = () => undefined
  const file = join(pc.folder, 'stolen')
  expect(await status(line.get(to, '0/0', { file, from: 0, total: 1, moved }))).toBe(403)
  expect(existsSync(file)).toBe(false)
  expect(pc.options.devices.list()).toEqual([])
  expect(there.state.step).toBe('code')
})

test('gives nobody more than three tries, and never says yes by itself', async () => {
  const { there, to, pc } = await start()
  const line = nodeLine(newIdentity())
  await line.call(to, 'hello', hello())
  for (let tries = 0; tries < 3; tries++) {
    const number = String(tries).repeat(64)
    await line.call(to, 'pair-begin', JSON.stringify({ promise: await promiseOf(number) }))
    await line.call(to, 'pair-open', JSON.stringify({ number }))
    // The name is only text, on one line.
    expect(there.state).toMatchObject({ step: 'compare', device: 'Someone<b>' })
    expect(await line.call(to, 'pair-answer', '{"yes":true}')).toBe('{"state":"waiting"}')
  }
  const promise = JSON.stringify({ promise: 'a'.repeat(64) })
  expect(await status(line.call(to, 'pair-begin', promise))).toBe(403)
  expect(there.state).toMatchObject({ step: 'failed' })
  expect(there.state.problem).toContain('three times')
  // Another certificate does not help.
  expect(await status(nodeLine(newIdentity()).call(to, 'hello', hello()))).not.toBe(200)
  expect(pc.options.devices.list()).toEqual([])
})

test('takes a number only once, and only the one that was promised', async () => {
  const { to } = await start()
  const line = nodeLine(newIdentity())
  await line.call(to, 'hello', hello())
  const [promised, other] = ['1'.repeat(64), '2'.repeat(64)]
  const begin = JSON.stringify({ promise: await promiseOf(promised) })
  await line.call(to, 'pair-begin', begin)
  expect(await status(line.call(to, 'pair-open', JSON.stringify({ number: other })))).toBe(403)
  // The right one is too late now, and what was said before cannot be said again.
  expect(await status(line.call(to, 'pair-open', JSON.stringify({ number: promised })))).toBe(403)
})

test('lets no second device in between', async () => {
  const { there, to } = await start()
  const { call } = await paired(there, to)
  const other = nodeLine(newIdentity())
  expect(await status(other.call(to, 'hello', hello()))).toBe(409)
  expect(await status(other.call(to, 'sum', '{"item":0,"file":0}'))).toBe(403)
  const moved = () => undefined
  const piece = { file: import.meta.filename, from: 0, total: 1, moved }
  expect(await status(other.put(to, '0/0', piece))).not.toBe(200)
  expect(await call('sum', { item: 0, file: 0 })).toHaveProperty('sha256')
})

test('refuses harmful names and everything that is no video, sound or picture', async () => {
  const { there, to } = await start()
  const { line } = await paired(there, to)
  const names = [
    ...['../../x.mp4', '..\\x.mp4', 'C:\\x.mp4', '/x.mp4', 'x.mp4:y.mp4', '..', '.mp4/..'],
    ...['x.exe', 'x.mp4.lnk', 'x', 'x\u0000.mp4', `${'x'.repeat(300)}.mp4`],
  ]
  for (const name of names) {
    const text = JSON.stringify({ items: [video(name, 5)] })
    expect(await status(line.call(to, 'offer', text)), name).toBe(400)
  }
  const strange = [
    { ...video('a.mp4', 5), videoId: '"><script>' },
    { ...video('a.mp4', -1) },
    { ...video('a.mp4', 5), picture: 'javascript:alert(1)' },
    { ...video('a.mp4', 5), files: [] },
  ]
  for (const item of strange) {
    expect(await status(line.call(to, 'offer', JSON.stringify({ items: [item] })))).toBe(400)
  }
  expect(there.state.step).toBe('wait')
})

test('gives a name that Windows cannot have a harmless form', async () => {
  const { there, to, pc } = await start()
  const { line, call } = await paired(there, to)
  await call('offer', { items: [video('CON.mp4', 5)] })
  await until(() => there.state.step === 'ask')
  there.answer(true)
  await until(() => there.state.step === 'wait')
  const file = join(pc.folder, 'five')
  writeFileSync(file, 'five!')
  await line.put(to, '0/0', { file, from: 0, total: 5, moved: () => undefined })
  const sums = [sha(Buffer.from('five!'))]
  expect(await call('finish', { item: 0, sums })).toEqual({ problem: null })
  // Said twice, it is still saved once.
  expect(await call('finish', { item: 0, sums })).toEqual({ problem: null })
  expect(readdirSync(pc.saveFolder)).toContain('_CON.mp4')
  expect(pc.options.history.list()).toHaveLength(2)
})

test('takes no byte before the user has said yes, and never more than was announced', async () => {
  const { there, to, pc } = await start()
  const { line, call } = await paired(there, to)
  const file = join(pc.folder, 'large')
  writeFileSync(file, randomBytes(1_000_000))
  const put = (path: string, total: number, from = 0) =>
    status(line.put(to, path, { file, from, total, moved: () => undefined }))
  await call('offer', { items: [video('a.mp4', 1000)] })
  await until(() => there.state.step === 'ask')
  expect(await put('0/0', 1_000_000)).not.toBe(200)
  there.answer(true)
  await until(() => there.state.step === 'wait')
  expect(await put('0/0', 1_000_000)).not.toBe(200)
  expect(await put('0/1', 1_000_000)).not.toBe(200)
  expect(await call('have', { item: 0, file: 0 })).toEqual({ bytes: 0 })
  // What arrives is another file than the one of the checksum.
  writeFileSync(file, randomBytes(1000))
  expect(await put('0/0', 1000)).toBe(200)
  const sums = ['c'.repeat(64)]
  expect((await call('finish', { item: 0, sums })).problem).toContain('damaged')
  expect(pc.options.history.list()).toHaveLength(1)
  expect(await call('have', { item: 0, file: 0 })).toEqual({ bytes: 0 })
})

test('reads no long message of a stranger', async () => {
  const { to } = await start()
  const line = nodeLine(newIdentity())
  const long = JSON.stringify({ version: 1, name: 'x'.repeat(100_000), isKnown: false })
  expect(await status(line.call(to, 'hello', long))).not.toBe(200)
  expect(await status(line.call(to, 'hello', '{'))).toBe(400)
  expect(await status(line.call(to, 'constructor', '{}'))).toBe(404)
})

test('needs TLS 1.3 and a certificate, so nobody can listen in', async () => {
  const { to } = await start()
  const [said, old, bare] = await Promise.all([
    new Promise<string>((done) => {
      let text = ''
      const socket = connectPlain(to.port, HERE, () => socket.write('GET / HTTP/1.1\r\n\r\n'))
      socket.on('data', (piece) => (text += piece.toString('latin1')))
      socket.on('error', () => undefined).on('close', () => done(text))
    }),
    new Promise<string>((done) => {
      const options = { port: to.port, host: HERE, rejectUnauthorized: false } as const
      const socket = connect({ ...options, maxVersion: 'TLSv1.2' }, () => done('connected'))
      socket.on('error', () => done('refused'))
    }),
    new Promise<string>((done) => {
      const options = { port: to.port, host: HERE, rejectUnauthorized: false } as const
      let text = ''
      const socket = connect(options, () =>
        socket.write('POST /call/hello HTTP/1.1\r\nHost: x\r\nContent-Length: 2\r\n\r\n{}'),
      )
      socket.on('data', (piece) => (text += String(piece))).on('error', () => undefined)
      socket.on('close', () => done(text))
    }),
  ])
  expect(said).not.toContain('Grabmux')
  expect(old).toBe('refused')
  expect(bare).toContain('403')
})

test('still answers after a thousand connections', async () => {
  const { there, to } = await start()
  const { call } = await paired(there, to)
  const sockets: Socket[] = []
  for (let count = 0; count < 1000; count++) {
    const socket = connectPlain(to.port, HERE)
    socket.on('error', () => undefined)
    sockets.push(socket)
  }
  await new Promise((done) => setTimeout(done, 500))
  // Those that say nothing are sent away after some seconds.
  let reply: unknown
  while (!reply) {
    reply = await call('wanted', {}).catch(() => undefined)
    await new Promise((done) => setTimeout(done, 300))
  }
  sockets.forEach((socket) => socket.destroy())
  expect(reply).toEqual({ state: 'waiting' })
}, 20_000)

test('says so when the drive is full, before and during it', async () => {
  const [pc, phone] = [device('PC'), device('Phone')]
  const id = phone.save('youtube:bbbbbbbbbbb', 'b.mp4', 'from the phone')
  const [there, here] = [pcOf(pc), phoneOf(phone)]
  open.push(there, here)
  vi.spyOn(saving, 'checkSaveFolder').mockResolvedValue({
    ...{ ok: false, problem: 'not-enough-space', message: 'There is not enough space.' },
  })
  await here.open({ ids: [id], address: (await there.open({ ids: [] })).address! })
  await pair(there, here)
  await until(() => there.state.step === 'failed' && here.state.step === 'failed')
  expect(there.state.problem).toBe('There is not enough space.')
  vi.restoreAllMocks()
  await here.open({ ids: [id], address: (await there.open({ ids: [] })).address! })
  await until(() => there.state.step === 'ask')
  const full = Object.assign(new Error('full'), { code: 'ENOSPC' })
  vi.spyOn(there, 'incoming').mockRejectedValue(full)
  there.answer(true)
  await until(() => here.state.step === 'failed')
  expect(here.state.problem).toContain('drive of the PC is full')
  expect(there.state.problem).toContain('is full')
  expect(pc.options.history.list()).toEqual([])
})

test.each([
  ['192.168.1.5', true],
  ['10.0.2.2', true],
  ['172.16.0.1', true],
  ['::ffff:192.168.1.5', true],
  ['172.32.0.1', false],
  ['8.8.8.8', false],
  ['127.0.0.1', false],
  ['192.168.1.256', false],
  ['192.168.1.5.example.com', false],
  ['fe80::1', false],
])('knows whether %s is at home', (address, isHome) => {
  expect(isAtHome(address)).toBe(isHome)
})
