import { afterEach, expect, test, vi } from 'vitest'
import type { SendState } from '@shared/api'
import { words } from '@shared/ui/common/words'

const openSending = vi.fn(() => Promise.resolve())
let tell: (state: SendState) => void
vi.stubGlobal('grabmux', {
  ...{ openSending, closeSending: () => Promise.resolve(null) },
  ...{ onDownloadEvent: () => undefined, onQueueChange: () => undefined },
  onSending: (listener: typeof tell) => (tell = listener),
})
const { useSendStore } = await import('@shared/ui/send/send-store')
const { sendName, sendView } = await import('@shared/ui/send/send-view')

const state: SendState = {
  ...{ step: 'closed', address: null, digits: null, device: null, other: null },
  ...{ going: [], coming: [], room: null, moving: null, sent: 0, received: 0 },
  ...{ problem: null, note: null, question: 0 },
}
const view = (change: Partial<SendState>) => sendView({ ...state, ...change })
afterEach(() => void (words.thisDevice = 'PC'))

test('names what it sends to', () => {
  expect([sendName('phone'), sendName('pc'), sendName(null)]).toEqual([
    ...['Send to phone', 'Send to PC', 'Receive'],
  ])
})

test('asks about a phone, and about a code that does not say whose it is', () => {
  expect(view({ step: 'connect', other: 'phone' })).toMatchObject({
    title: 'Connect to this phone?',
    text: 'Say yes only if you have just read the code on the screen of the other phone.',
  })
  expect(view({ step: 'connect', device: '192.168.1.20' })).toMatchObject({
    title: 'Connect to this device?',
    text: 'Its address in your network is 192.168.1.20. Say yes only if you have just read the code on the screen of your other device.',
  })
})

test('calls the other device what it is, as seen from this one', () => {
  const answer = (other: SendState['other']) => view({ step: 'wait', other }).text
  expect(answer('phone')).toBe('Answer the question on the phone.')
  words.thisDevice = 'phone'
  expect(answer('phone')).toBe('Answer the question on the other phone.')
  expect(answer('pc')).toBe('Answer the question on the PC.')
  expect(view({ step: 'looking' }).title).toBe('Looking for the other device')
  expect(view({ step: 'making' })).toMatchObject({ title: 'Making the code', isWaiting: true })
})

test('says how much room there is before anything is saved, if that is known', () => {
  words.thisDevice = 'phone'
  const coming = [{ title: 'Boats', bytes: 5_000_000 }]
  expect(view({ step: 'ask', coming, room: 12 * 1024 ** 3 }).room).toBe(
    '12 GB are free on this phone.',
  )
  expect(view({ step: 'ask', coming }).room).toBeNull()
})

test('shows a code only to a phone, and reads the one of a PC', async () => {
  const { show, start, again, close } = useSendStore.getState()
  show([7], 'phone')
  await start()
  expect(openSending).toHaveBeenLastCalledWith({ ids: [7], shows: true })
  show([7], 'pc')
  await start()
  expect(openSending).toHaveBeenLastCalledWith({ ids: [7], shows: false })
  close()
  // The camera has read a code, and then it was the one of a phone.
  await start('grabmux://connect/x')
  expect(openSending).toHaveBeenLastCalledWith({ ids: [], address: 'grabmux://connect/x' })
  tell({ ...state, step: 'done', other: 'phone' })
  again()
  expect(useSendStore.getState()).toMatchObject({ isOpen: true, state: null, to: 'phone' })
})
