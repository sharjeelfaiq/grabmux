import { randomBytes } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, test } from 'vitest'
import type { Sending } from '@shared/backend/send/sending'
import { device, pair, pcOf, phoneOf, readCode, until } from './two-devices'

const open: Sending[] = []
const keep = <T extends Sending>(side: T) => {
  open.push(side)
  return side
}
afterEach(async () => {
  for (const side of open.splice(0)) await side.close()
})

test('sends a video from the PC to a new phone, with its picture and its entry', async () => {
  const [pc, phone] = [device('PC'), device('Phone')]
  const content = randomBytes(3_000_000)
  const id = pc.save('youtube:aaaaaaaaaaa', 'Clip [a].mp4', content)
  pc.options.pictures.put('youtube:aaaaaaaaaaa', Buffer.from([0xff, 0xd8, 0xff, 1]))
  const [there, here] = [keep(pcOf(pc)), keep(phoneOf(phone))]
  const { step, address } = await there.open({ ids: [id] })
  expect(step).toBe('code')
  await readCode(here, address!)
  await until(() => here.state.step === 'compare' && there.state.step === 'compare')
  expect(here.state.digits).toMatch(/^\d{6}$/)
  expect(there.state).toMatchObject({ digits: here.state.digits, device: 'Phone' })
  await pair(there, here)
  await until(() => here.state.step === 'ask')
  expect(here.state.coming).toEqual([
    { title: 'Title of youtube:aaaaaaaaaaa', bytes: content.length },
  ])
  expect(readdirSync(phone.saveFolder).filter((name) => !name.startsWith('.'))).toEqual([])
  here.answer(true)
  await until(() => here.state.step === 'done' && there.state.step === 'done')
  expect(there.state).toMatchObject({ sent: 1, received: 0 })
  expect(readdirSync(phone.saveFolder)).toEqual(['Clip [a].mp4', '.grabmux-received'].sort())
  expect(readFileSync(join(phone.saveFolder, 'Clip [a].mp4')).equals(content)).toBe(true)
  const [entry] = phone.options.history.list()
  expect(entry).toMatchObject({
    ...{ videoId: 'youtube:aaaaaaaaaaa', isCopied: false, durationSeconds: 5 },
    ...{ file: join(phone.saveFolder, 'Clip [a].mp4') },
  })
  expect(await phone.options.pictures.get('youtube:aaaaaaaaaaa')).toHaveLength(4)
  expect(phone.options.devices.list()).toMatchObject([{ name: 'PC' }])
  expect(pc.options.devices.list()).toMatchObject([{ name: 'Phone' }])
  await here.close()
  expect(existsSync(join(phone.saveFolder, '.grabmux-received'))).toBe(false)
})

test('takes the words below a video along, unless they are switched off or here already', async () => {
  const pc = device('PC')
  const ids = ['aaaaaaaaaaa', 'bbbbbbbbbbb'].map((id) => pc.save(`youtube:${id}`, `${id}.mp4`, id))
  pc.options.texts.putDescription('youtube:aaaaaaaaaaa', 'Two cups\nof flour')
  for (const { keepTexts, own, kept } of [
    { keepTexts: true, own: undefined, kept: 'Two cups\nof flour' },
    { keepTexts: true, own: 'Mine', kept: 'Mine' },
    { keepTexts: false, own: undefined, kept: undefined },
  ]) {
    const phone = device('Phone')
    phone.options.settings.set({ keepTexts })
    if (own) phone.options.texts.putDescription('youtube:aaaaaaaaaaa', own)
    const [there, here] = [keep(pcOf(pc)), keep(phoneOf(phone))]
    const { address } = await there.open({ ids })
    await readCode(here, address!)
    await pair(there, here)
    await until(() => here.state.step === 'ask')
    here.answer(true)
    await until(() => here.state.step === 'done' && there.state.step === 'done')
    expect(phone.options.history.count).toBe(2)
    expect(phone.options.texts.description('youtube:aaaaaaaaaaa')).toBe(kept)
    expect(phone.options.texts.description('youtube:bbbbbbbbbbb')).toBeUndefined()
    for (const side of open.splice(0)) await side.close()
  }
})

test('sends both ways at once, and goes on after a broken connection', async () => {
  const [pc, phone] = [device('PC'), device('Phone')]
  const [ours, theirs] = [randomBytes(6_000_000), randomBytes(5_000_000)]
  const ids = [pc.save('youtube:aaaaaaaaaaa', 'a.mkv', ours)]
  const phoneIds = [phone.save('youtube:bbbbbbbbbbb', 'b.mp4', theirs)]
  const hooks: { cutAfter?: number } = { cutAfter: 1_500_000 }
  const [there, here] = [keep(pcOf(pc)), keep(phoneOf(phone, hooks))]
  const { address } = await there.open({ ids })
  await readCode(here, address!, phoneIds)
  await pair(there, here)
  await until(() => here.state.step === 'ask' && there.state.step === 'ask')
  there.answer(true)
  here.answer(true)
  await until(() => hooks.cutAfter === undefined)
  // The next file breaks too.
  hooks.cutAfter = 5_500_000
  await until(() => here.state.step === 'done' && there.state.step === 'done')
  expect(hooks.cutAfter).toBeUndefined()
  expect(phone.states.some(({ problem }) => problem?.includes('tries again'))).toBe(true)
  expect(readFileSync(join(phone.saveFolder, 'a.mkv')).equals(ours)).toBe(true)
  expect(readFileSync(join(pc.saveFolder, 'b.mp4')).equals(theirs)).toBe(true)
  expect(here.state).toMatchObject({ sent: 1, received: 1 })
  expect(there.state).toMatchObject({ sent: 1, received: 1 })
})

test('finds a paired PC again without the code, and never replaces a file', async () => {
  const [pc, phone] = [device('PC'), device('Phone')]
  const port = 47_000 + Math.floor(Math.random() * 500)
  const [there, here] = [keep(pcOf(pc, port)), keep(phoneOf(phone))]
  const { address } = await there.open({ ids: [] })
  await readCode(here, address!)
  await pair(there, here)
  await until(() => here.state.step === 'done')
  await there.close()
  const id = phone.save('youtube:bbbbbbbbbbb', 'b.mp4', 'from the phone')
  writeFileSync(join(pc.saveFolder, 'b.mp4'), 'already here')
  // The phone waits until the user opens sending on the PC.
  await here.open({ ids: [id] })
  expect(here.state.step).toBe('code')
  await there.open({ ids: [] })
  await until(() => there.state.step === 'ask')
  there.answer(true)
  await until(() => here.state.step === 'done')
  expect(readFileSync(join(pc.saveFolder, 'b.mp4'), 'utf8')).toBe('already here')
  expect(readFileSync(join(pc.saveFolder, 'b (2).mp4'), 'utf8')).toBe('from the phone')
})

test('keeps the address of a PC, never the one of a phone, and nothing of a network', async () => {
  for (const name of ['PC', 'Other phone']) {
    const [other, phone] = [device(name), device('Phone')]
    const [there, here] = [keep(pcOf(other)), keep(phoneOf(phone))]
    const { address } = await there.open({ ids: [] })
    const password = 'k'.repeat(16)
    await readCode(here, `${address!}/DIRECT-g7-Kites123/${password}`)
    await pair(there, here)
    await until(() => here.state.step === 'done')
    expect(phone.options.devices.addresses()).toEqual(name === 'PC' ? [address] : [])
    expect(phone.options.devices.list()).toMatchObject([{ name }])
    // Said again without an address, like by a device that calls.
    phone.options.devices.use(phone.options.devices.list()[0]!)
    expect(phone.options.devices.addresses()).toEqual(name === 'PC' ? [address] : [])
    for (const { stored } of [phone, other]) {
      expect(stored()).toContain('paired_devices')
      expect(stored()).not.toContain(password)
      expect(stored()).not.toContain('DIRECT-')
    }
  }
})

test('asks for the digits again after one side has removed the other', async () => {
  const [pc, phone] = [device('PC'), device('Phone')]
  const [there, here] = [keep(pcOf(pc)), keep(phoneOf(phone))]
  await readCode(here, (await there.open({ ids: [] })).address!)
  await pair(there, here)
  await until(() => here.state.step === 'done')
  for (const one of [pc, phone]) {
    one.options.devices.forget(one.options.devices.list()[0]!.id)
    await readCode(here, (await there.open({ ids: [] })).address!)
    await pair(there, here)
    await until(() => here.state.step === 'done')
  }
})

test.each(['PC', 'phone'])('pairs nothing when the user of the %s says no', async (who) => {
  const [pc, phone] = [device('PC'), device('Phone')]
  const id = pc.save('youtube:aaaaaaaaaaa', 'a.mp4', 'secret')
  const [there, here] = [keep(pcOf(pc)), keep(phoneOf(phone))]
  await readCode(here, (await there.open({ ids: [id] })).address!)
  await until(() => there.state.step === 'compare' && here.state.step === 'compare')
  there.answer(who !== 'PC')
  here.answer(who !== 'phone')
  await until(() => here.state.step === 'failed')
  expect(here.state.problem).toBe('The devices were not paired.')
  await until(() => there.state.step === 'code')
  expect(pc.options.devices.list()).toEqual([])
  expect(phone.options.devices.list()).toEqual([])
})

test('saves nothing when the user does not want it, and tells the other side', async () => {
  const [pc, phone] = [device('PC'), device('Phone')]
  const id = phone.save('youtube:bbbbbbbbbbb', 'b.mp4', 'from the phone')
  const [there, here] = [keep(pcOf(pc)), keep(phoneOf(phone))]
  await readCode(here, (await there.open({ ids: [] })).address!, [id])
  await pair(there, here)
  await until(() => there.state.step === 'ask')
  there.answer(false)
  await until(() => here.state.step === 'failed')
  expect(here.state.problem).toBe('The other device did not take it.')
  expect(pc.options.history.list()).toEqual([])
  expect(there.state.step).toBe('done')
})

test('sends only files that Grabmux saved and that are still there', async () => {
  const pc = device('PC')
  const [gone, text] = [pc.save('youtube:aaaaaaaaaaa', 'a.mp4', 'a'), pc.save('x:1', 'b.txt', 'b')]
  renameSync(join(pc.saveFolder, 'a.mp4'), join(pc.saveFolder, 'other.mp4'))
  const there = keep(pcOf(pc))
  for (const ids of [[gone], [text], [999]]) {
    expect(await there.open({ ids })).toMatchObject({ step: 'failed', going: [] })
    expect(there.state.problem).toContain('moved, renamed or deleted')
  }
})

test('says when a code is none of Grabmux, and when nobody answers', async () => {
  const phone = device('Phone')
  const here = keep(phoneOf(phone))
  const pin = 'a'.repeat(64)
  for (const address of [
    'https://example.com/',
    `https://grabmux.app/connect#8.8.8.8/47653/${pin}`,
    `https://grabmux.app.example.com/connect#192.168.0.1/47653/${pin}`,
    `https://grabmux.app/connect#192.168.0.1/80/${pin}`,
    `https://grabmux.app/connect#v2/${pin}`,
  ]) {
    expect(await here.open({ ids: [], address }), address).toMatchObject({ step: 'failed' })
    expect(here.state.problem).toContain('Update Grabmux on both devices')
  }
  await readCode(here, `grabmux://connect/192.168.0.1/1024/${pin}`)
  await until(() => here.state.step === 'failed')
  expect(here.state.problem).toContain('Use the same Wi-Fi on both')
})

test('listens only while sending is open', async () => {
  const [pc, phone] = [device('PC'), device('Phone')]
  const [there, here] = [keep(pcOf(pc)), keep(phoneOf(phone))]
  const { address } = await there.open({ ids: [] })
  await there.close()
  expect(there.state.step).toBe('closed')
  await readCode(here, address!)
  await until(() => here.state.step === 'failed')
})
