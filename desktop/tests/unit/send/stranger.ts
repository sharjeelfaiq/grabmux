import { expect } from 'vitest'
import { LineError, type Place } from '@shared/backend/send/line'
import type { ListeningSide } from '@shared/backend/send/listening-side'
import { promiseOf, type Offered } from '@shared/backend/send/wire'
import { targetIn } from '@shared/facts/send/send-address'
import { newIdentity } from '../../../src/main/send/certificate'
import { HERE, nodeLine } from './node-line'
import { device, pcOf, until } from './two-devices'

// What the tests need for a device that does not follow the rules.

/** The PC of the user, who has opened sending with one video. */
export async function startPc(patienceMs?: number) {
  const pc = device('PC')
  const id = pc.save('youtube:aaaaaaaaaaa', 'a.mp4', 'a video of the user')
  const there = pcOf(pc, undefined, patienceMs)
  const { address } = await there.open({ ids: [id] })
  const { port, pin } = targetIn(address!)!
  return { pc, there, to: { host: HERE, port, pin } satisfies Place }
}

export const status = (work: Promise<unknown>) =>
  work.then(
    () => 200,
    (error: unknown) => (error instanceof LineError ? error.status : error),
  )

export const video = (name: string, bytes: number): Offered => ({
  ...{ videoId: 'youtube:bbbbbbbbbbb', title: 'Clip', quality: { kind: 'compatible' } },
  ...{ durationSeconds: 1, files: [{ title: 'Clip', name, bytes }], picture: null },
})
export const hello = (isKnown = false) =>
  JSON.stringify({ version: 1, name: 'Someone\u202e\n<b>', isKnown })

/** A device that the user has paired, and that then does what it wants. */
export async function paired(side: ListeningSide, to: Place) {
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
