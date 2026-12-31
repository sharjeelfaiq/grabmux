import type { EventEmitter } from 'node:events'
import type native from '../../modules/grabmux-engine/sending'
import type { DirectLink } from '../../modules/grabmux-engine/sending'

// DirectLink.kt for tests on this computer. There is no radio here, so this shows only what the app makes of the
// answers of Android, and nothing about the network itself.

interface Group {
  number: number
  name: string
}

type Opening = Parameters<(typeof native)['openDirect']>

/** What Android would say, and what the app has asked of it. */
export const direct = {
  /** Why Android does not make a network at 5 GHz or 2.4 GHz, or joins none. Null if it does. */
  no: { fast: null, slow: null, join: null } as Record<'fast' | 'slow' | 'join', string | null>,
  /** The network of this phone, or the one that it is in. */
  group: null as Group | null,
  /** Where the phone is that has made it. */
  host: '192.168.49.1',
  asked: [] as string[],
  otherFrequency: 0,
  /** How long Android needs. */
  ms: 0,
  passwords: [] as string[],
  /** Android ends the network, for example because Wi-Fi was switched off. */
  lose: () => {
    const { group } = direct
    direct.group = null
    events?.emit('onDirectLost', { number: group!.number })
  },
}
/** As on a phone whose user was not asked for the permission yet. */
export const refuseAll = () => {
  const no = { fast: 'REFUSED', slow: 'REFUSED', join: 'REFUSED' }
  Object.assign(direct, { no, group: null, asked: [], otherFrequency: 0, ms: 0, passwords: [] })
}
refuseAll()

let events: EventEmitter | undefined
let over = 0
let made = 0

export const nativeLink = (told: EventEmitter) => {
  events = told
  const begin = async (
    what: 'fast' | 'slow' | 'join',
    group: Group,
    password: string,
    patienceMs = 0,
  ): Promise<DirectLink> => {
    const fail = (reason: string) =>
      Object.assign(new Error('No link'), { code: `DIRECT_${reason}` })
    direct.asked.push(what)
    direct.passwords.push(password)
    const end = Date.now() + direct.ms
    do {
      if (group.number <= over) throw fail('STOPPED')
      await new Promise((done) => setTimeout(done, 5))
    } while (Date.now() < end)
    const patience = Date.now() + patienceMs
    for (let reason = direct.no[what]; reason; reason = direct.no[what]) {
      if (group.number <= over) throw fail('STOPPED')
      if (Date.now() >= patience) throw fail(reason)
      await new Promise((done) => setTimeout(done, 5))
    }
    if (group.number <= over) throw fail('STOPPED')
    direct.group = group
    const frequency = what === 'slow' ? 2437 : 5180
    return { host: direct.host, frequency, otherFrequency: direct.otherFrequency }
  }
  return {
    newNetwork: () => {
      const number = String(++made).padStart(2, '0')
      return {
        name: `DIRECT-g${number.at(-1)!}-Kites0${number}`,
        password: `Abcdefgh123456${number}`,
      }
    },
    openDirect: (...[number, name, password, isFast, patienceMs]: Opening) =>
      begin(isFast ? 'fast' : 'slow', { number, name }, password, patienceMs),
    joinDirect: (number: number, name: string, password: string) =>
      begin('join', { number, name }, password),
    closeDirect: async (number: number) => {
      over = Math.max(over, number)
      direct.asked.push('close')
      if (direct.group && direct.group.number <= number) direct.group = null
    },
  }
}
