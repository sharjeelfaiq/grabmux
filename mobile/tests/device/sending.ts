import type { SendState } from '@shared/api'
import { addressFor, targetIn } from '@shared/facts/send/send-address'
import { Linking } from 'react-native'
import { joinLink } from '../../src/backend/send/direct-link'
import native from '../../modules/grabmux-engine/sending'
import { saveClip } from './save-clip'

// The side of the phone that shows a code, with the real backend and without its page. The program
// scripts/emulator/stranger-tests.mjs comes to it as other devices do. It reads here in the log how far the phone is.

/** Opens this phone for other devices. What it should do then is the end of the address, after a number. */
export const DOOR = 'grabmux://device-door'

/** The code without the network of the phone, because its password never belongs in a log. */
function withoutNetwork(address: string | null) {
  const target = address === null ? undefined : targetIn(address)
  if (!target) return { address: null, isDirect: false }
  const { hosts, port, pin, network } = target
  return { address: addressFor({ hosts, port, pin }), isDirect: network !== undefined }
}

const tell = (what: object) => console.log(`DEVICE-DOOR ${JSON.stringify(what)}`)

export async function listenForStrangers(): Promise<void> {
  const { client, saved } = await saveClip({ kind: 'best', container: 'mp4' })
  let now: SendState | undefined
  client.onSending((state) => {
    now = state
    const { step, address, digits, sent, received, problem, note } = state
    tell({ step, ...withoutNetwork(address), digits, sent, received, problem, note })
  })
  const answer = (yes: boolean) => client.answerSending({ yes, question: now!.question })
  const orders: Record<string, () => Promise<unknown>> = {
    open: () => client.openSending({ ids: [saved.id], shows: true }),
    yes: () => answer(true),
    no: () => answer(false),
    close: () => client.closeSending(),
    /** The phone calls itself in its Wi-Fi, because the program only comes over the cable. */
    self: async () => {
      const { hosts, port, pin } = targetIn(now!.address!)!
      const hello = JSON.stringify({ version: 1, name: 'This phone', isKnown: false })
      const reply = await native.call(hosts[0]!, port, pin, 'hello', hello)
      await native.call(hosts[0]!, port, pin, 'end', '{}')
      tell({ self: JSON.parse(reply) as object })
    },
    /** Tries to join the network of a phone that is not there. */
    join: async () => {
      const network = { name: 'DIRECT-xy-Nobody00', password: 'k'.repeat(16) }
      const link = new AbortController()
      const why = await joinLink(network, link.signal).then(
        () => 'It is there',
        ({ message }: Error) => message,
      )
      link.abort()
      tell({ why })
    },
    /** Only brings the app back to the front. */
    look: async () => undefined,
  }
  Linking.addEventListener('url', ({ url }) => {
    const [, number, order] = /^grabmux:\/\/device-door\/(\d+)\/(\w+)$/.exec(url) ?? []
    const run = order && orders[order]
    if (!run) return
    void run().then(
      () => tell({ done: Number(number), trouble: null }),
      (error: unknown) => tell({ done: Number(number), trouble: String(error) }),
    )
  })
  tell({ done: 0 })
}
