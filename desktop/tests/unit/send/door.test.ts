import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { connect as connectPlain } from 'node:net'
import { join } from 'node:path'
import { connect } from 'node:tls'
import { afterEach, expect, test, vi } from 'vitest'
import { Inbox } from '@shared/backend/send/inbox'
import { ListeningSide } from '@shared/backend/send/listening-side'
import { targetIn } from '@shared/facts/send/send-address'
import { newIdentity } from '../../../src/main/send/certificate'
import { openDoor } from '../../../src/main/send/door'
import { HERE, nodeLine } from './node-line'
import { hello, paired, startPc, status, video } from './stranger'
import { device, sha, until } from './two-devices'

// When the PC listens, for how long, and to whom.

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
const listens = (port: number) =>
  new Promise<boolean>((done) => {
    const socket = connectPlain(port, HERE, () => done(Boolean(socket.destroy())))
    socket.on('error', () => done(false))
  })
afterEach(() => vi.restoreAllMocks())

/** A PC whose key takes a moment, and all the ports that it has ever opened. */
function slowPc() {
  const pc = device('PC')
  const ports: number[] = []
  const side = new ListeningSide(pc.options, async (side) => {
    const identity = () => wait(20).then(() => pc.identity)
    const door = await openDoor(side, { identity, test: { host: HERE } })
    ports.push(door.port)
    return door
  })
  return { side, ports }
}

test('listens at one place at most, also when it is opened twice at once', async () => {
  const { side, ports } = slowPc()
  await Promise.all([side.open({ ids: [] }), side.open({ ids: [] })])
  // The first one was not wanted any more before it began.
  expect(await Promise.all(ports.map(listens))).toEqual([true])
  await side.open({ ids: [] })
  expect(await Promise.all(ports.map(listens))).toEqual([false, true])
  await side.close()
  expect(await Promise.all(ports.map(listens))).toEqual([false, false])
})

test('does not listen when it is closed while it opens', async () => {
  const { side, ports } = slowPc()
  const opening = side.open({ ids: [] })
  await wait(5)
  await side.close()
  await opening
  expect(side.state.step).toBe('closed')
  // Nobody has waited for this door, and it closes as soon as it is there.
  await until(() => ports.length === 1)
  await wait(50)
  expect(side.state.step).toBe('closed')
  expect(await Promise.all(ports.map(listens))).toEqual([false])
})

test('opens again with a new code for the same videos, but only while nobody is paired', async () => {
  const { side, ports } = slowPc()
  await side.open({ ids: [] })
  const before = side.state.address
  await side.renew()
  expect(side.state.step).toBe('code')
  expect(side.state.address).not.toBe(before)
  expect(await Promise.all(ports.map(listens))).toEqual([false, true])
  const { port, pin } = targetIn(side.state.address!)!
  await paired(side, { host: HERE, port, pin })
  await side.renew()
  expect(side.state.step).toBe('wait')
  // Closing comes before what was still to be opened again.
  await side.open({ ids: [] })
  await Promise.all([side.renew(), side.close()])
  await side.renew()
  expect(side.state.step).toBe('closed')
  await wait(100)
  expect(await Promise.all(ports.map(listens))).not.toContain(true)
})

test('stops listening soon after the end, and answers nobody until then', async () => {
  vi.useFakeTimers({ toFake: ['setInterval'] })
  const { there, to } = await startPc()
  const { call } = await paired(there, to)
  await call('offer', { items: [] })
  await call('saved', { item: 0 })
  await call('end', {})
  expect(there.state).toMatchObject({ step: 'done', sent: 1 })
  expect(await status(call('hello', JSON.parse(hello(true))))).toBe(403)
  expect(await status(call('offer', { items: [] }))).toBe(403)
  vi.advanceTimersByTime(6000)
  await until(() => !there['door'])
  expect(await listens(to.port)).toBe(false)
  // The user can still read how it ended.
  expect(there.state).toMatchObject({ step: 'done', sent: 1 })
  await there.close()
})

test('saves only what the user has seen, whatever is offered after it', async () => {
  const { there, to, pc } = await startPc()
  const { line, call } = await paired(there, to)
  const opened = vi.spyOn(Inbox.prototype, 'open')
  await call('offer', { items: [video('harmless.mp4', 5)] })
  await until(() => there.state.step === 'ask')
  // The same again is an answer that was lost.
  expect(await status(call('offer', { items: [video('harmless.mp4', 5)] }))).toBe(200)
  expect(await status(call('offer', { items: [video('other.mp4', 5)] }))).toBe(403)
  expect(opened).toHaveBeenCalledTimes(1)
  const { question } = there.state
  // It begins again, so the user is asked again. The answer to the old question comes too late.
  await call('hello', JSON.parse(hello(true)))
  expect(there.state).toMatchObject({ step: 'wait', coming: [] })
  const answering = call('offer', { items: [video('other.mp4', 5)] })
  there.answer(true, question)
  await answering
  await until(() => there.state.step === 'ask')
  there.answer(true, question)
  await wait(20)
  expect(there.state.step).toBe('ask')
  expect(await call('wanted', {})).toEqual({ state: 'waiting' })
  const file = join(pc.folder, 'five')
  writeFileSync(file, 'five!')
  const piece = { file, from: 0, total: 5, moved: () => undefined }
  expect(await status(line.put(to, '0/0', piece))).toBe(403)
  expect(readdirSync(pc.saveFolder).filter((name) => !name.startsWith('.'))).toEqual(['a.mp4'])
  await there.close()
})

test('gives several files over one connection', async () => {
  const { there, to, pc } = await startPc()
  const { line, call } = await paired(there, to)
  await call('offer', { items: [] })
  for (const name of ['one', 'two', 'three']) {
    const file = join(pc.folder, name)
    await line.get(to, '0/0', { file, from: 0, total: 19, moved: () => undefined })
    expect(readFileSync(file, 'utf8')).toBe('a video of the user')
  }
  await there.close()
})

test('waits as long as a checksum takes, and works it out once', async () => {
  const { there, to, pc } = await startPc(300)
  const { call } = await paired(there, to)
  let times = 0
  pc.options.sumOf = async () => {
    times++
    await wait(1200)
    return sha(Buffer.from('a'))
  }
  const place = { item: 0, file: 0 }
  const sums = await Promise.all([call('sum', place), wait(100).then(() => call('sum', place))])
  expect(sums).toEqual([{ sha256: sha(Buffer.from('a')) }, { sha256: sha(Buffer.from('a')) }])
  expect(times).toBe(1)
  await there.close()
})

test('gives no other device the place of a phone that waits for a checksum', async () => {
  const { there, to, pc } = await startPc()
  const { call } = await paired(there, to)
  let finish = () => {}
  pc.options.sumOf = () => new Promise((done) => (finish = () => done('a'.repeat(64))))
  const sum = call('sum', { item: 0, file: 0 })
  await wait(50)
  const now = Date.now()
  const clock = vi.spyOn(Date, 'now').mockReturnValue(now + 200_000)
  const other = nodeLine(newIdentity())
  expect(await status(other.call(to, 'hello', hello()))).toBe(409)
  finish()
  expect(await sum).toHaveProperty('sha256')
  // Then it has a minute and a half to come back.
  clock.mockReturnValue(now + 280_000)
  expect(await status(other.call(to, 'hello', hello()))).toBe(409)
  clock.mockReturnValue(now + 300_000)
  expect(await status(other.call(to, 'hello', hello()))).toBe(200)
  clock.mockRestore()
  await there.close()
})

test('sends away who speaks too slowly', async () => {
  const { there, to } = await startPc(500)
  const { key, cert } = newIdentity()
  const began = Date.now()
  await new Promise<void>((done) => {
    const socket = connect({ ...to, key, cert, rejectUnauthorized: false }, () => {
      socket.write('POST /call/hello HTTP/1.1\r\nHost: x\r\nContent-Length: 1000\r\n\r\n')
      const timer = setInterval(() => socket.write(' '), 50)
      socket.on('close', () => done(clearInterval(timer)))
    })
    socket.on('error', () => undefined)
  })
  expect(Date.now() - began).toBeLessThan(3000)
  await there.close()
})

test('keeps no place for a stranger that has tried too often', async () => {
  const { there, to, pc } = await startPc()
  const line = nodeLine(newIdentity())
  await line.call(to, 'hello', hello())
  const promise = JSON.stringify({ promise: 'a'.repeat(64) })
  for (let tries = 0; tries < 3; tries++) await line.call(to, 'pair-begin', promise)
  expect(await status(line.call(to, 'pair-begin', promise))).toBe(403)
  expect(there.state.step).toBe('failed')
  expect(await status(line.call(to, 'end', '{}'))).toBe(403)
  const { address } = await there.open({ ids: [] })
  const again = { host: HERE, port: targetIn(address!)!.port, pin: to.pin }
  await paired(there, again)
  expect(pc.options.devices.list()).toHaveLength(1)
  await there.close()
})

test('knows the phone also when an earlier session goes on', async () => {
  const { there, to } = await startPc()
  const { key, cert } = newIdentity()
  const ask = (session?: Buffer) =>
    new Promise<{ isReused: boolean; answer: string; session: Buffer }>((done) => {
      let [answer, next, isReused] = ['', Buffer.alloc(0), false]
      const options = { ...to, key, cert, session, rejectUnauthorized: false }
      const socket = connect(options, () => {
        isReused = socket.isSessionReused()
        const text = hello()
        socket.write(
          `POST /call/hello HTTP/1.1\r\nHost: x\r\nConnection: close\r\nContent-Length: ${Buffer.byteLength(text)}\r\n\r\n${text}`,
        )
      })
      socket.on('session', (session) => (next = session))
      socket.on('data', (piece) => (answer += String(piece)))
      socket.on('close', () => done({ isReused, answer, session: next }))
    })
  const first = await ask()
  const second = await ask(first.session)
  expect([first.isReused, second.isReused]).toEqual([false, true])
  expect(second.answer).toContain('200 OK')
  await there.close()
})
