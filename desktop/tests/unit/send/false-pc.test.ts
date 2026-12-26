import { expect, test } from 'vitest'
import type { Line } from '@shared/backend/send/line'
import { PhoneSide } from '@shared/backend/send/phone-side'
import { device, readCode, until } from './two-devices'

// Someone in the same network, whose code or link the user has opened. It answers whatever it likes.

const LINK = `grabmux://connect/192.168.1.66/47653/${'e'.repeat(64)}`

function meet(says: Record<string, unknown>) {
  const phone = device('Phone')
  const id = phone.save('youtube:bbbbbbbbbbb', 'b.mp4', 'only for the own PC')
  const heard: string[] = []
  const line: Line = {
    me: () => Promise.resolve('a'.repeat(64)),
    call: (_to, name, text) => {
      heard.push(`${name} ${text}`)
      return Promise.resolve(JSON.stringify(says[name] ?? {}))
    },
    get: () => Promise.reject(new Error('Nothing is wanted from there')),
    put: (_to, path) => {
      heard.push(`file ${path}`)
      return Promise.resolve()
    },
    stop: () => undefined,
  }
  const side = new PhoneSide(phone.options, line, () => new Promise((done) => setTimeout(done, 5)))
  return { phone, id, heard, side }
}

const EAGER = {
  'pair-begin': { number: '1'.repeat(64) },
  'pair-answer': { state: 'yes' },
  offer: { items: [] },
  wanted: { state: 'yes' },
  have: { bytes: 0 },
  finish: { problem: null },
}
const NOTHING_OF_THE_USER = /^(hello|pair-begin|pair-open|pair-answer|end) /

test.each([true, false])(
  'gets no video by saying that it is known already (%s)',
  async (isPaired) => {
    const { phone, id, heard, side } = meet({
      hello: { version: 1, name: 'My PC', isPaired },
      ...EAGER,
    })
    await readCode(side, LINK, [id])
    await until(() => heard.filter((call) => call.startsWith('pair-answer')).length > 5)
    // It has said yes for a long time, and the user has not.
    expect(side.state.step).toBe('compare')
    expect(phone.options.devices.list()).toEqual([])
    side.answer(false)
    await until(() => side.state.step === 'failed')
    expect(side.state.problem).toBe('The devices were not paired.')
    expect(phone.options.devices.list()).toEqual([])
    expect(heard.filter((call) => !NOTHING_OF_THE_USER.test(call))).toEqual([])
    expect(heard.join()).not.toContain('Title of')
  },
)

test('hears nothing of a phone whose user did not want to connect', async () => {
  const { id, heard, side, phone } = meet({ hello: { version: 1, name: 'My PC', isPaired: true } })
  expect(await side.open({ ids: [id], address: LINK })).toMatchObject({
    ...{ step: 'connect', device: '192.168.1.66' },
  })
  side.answer(false)
  await until(() => side.state.step === 'code')
  await new Promise((done) => setTimeout(done, 50))
  expect(heard).toEqual([])
  expect(phone.options.devices.list()).toEqual([])
  await side.close()
})

test('cannot end what is running with another link', async () => {
  const { id, heard, side } = meet({
    hello: { version: 1, name: 'My PC', isPaired: false },
    ...EAGER,
    // The transfer goes on until the connection is there again.
    have: { bytes: 1 },
  })
  let finish = () => {}
  side['options'].sumOf = () => new Promise((done) => (finish = () => done('f'.repeat(64))))
  await readCode(side, LINK, [id])
  await until(() => side.state.step === 'compare')
  side.answer(true)
  await until(() => side.state.step === 'moving')
  const other = LINK.replace(/e{64}/, 'd'.repeat(64))
  expect(await side.open({ ids: [], address: other })).toMatchObject({ step: 'moving' })
  finish()
  await until(() => side.state.step === 'done')
  expect(side.state.sent).toBe(1)
  expect(heard.at(-1)).toBe('end {}')
})
