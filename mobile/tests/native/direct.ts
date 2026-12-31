import type { DirectLink } from '../../modules/grabmux-engine/sending'

// DirectLink.kt for tests on this computer. There is no radio here, so this shows only what the app makes of the
// answers of Android, and nothing about the network itself.

interface Group {
  number: number
  name: string
}

/** What Android would say, and what the app has asked of it. */
export const direct = {
  /** Why Android does not make a network at 5 GHz or 2.4 GHz, or joins none. Null if it does. */
  no: { fast: null, slow: null, join: null } as Record<'fast' | 'slow' | 'join', string | null>,
  /** The network of this phone, or the one that it is in. */
  group: null as Group | null,
  asked: [] as string[],
  otherFrequency: 0,
  /** How long Android needs. */
  ms: 0,
  passwords: [] as string[],
}
/** As on a phone whose user was not asked for the permission yet. */
export const refuseAll = () => {
  const no = { fast: 'REFUSED', slow: 'REFUSED', join: 'REFUSED' }
  Object.assign(direct, { no, group: null, asked: [], otherFrequency: 0, ms: 0, passwords: [] })
}
refuseAll()

let over = 0
let made = 0

export const nativeLink = (host: string) => {
  const begin = async (
    what: 'fast' | 'slow' | 'join',
    group: Group,
    password: string,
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
    const reason = direct.no[what]
    if (reason) throw fail(reason)
    direct.group = group
    const frequency = what === 'slow' ? 2437 : 5180
    return { host, frequency, otherFrequency: direct.otherFrequency }
  }
  return {
    newNetwork: () => {
      const number = String(++made).padStart(2, '0')
      return {
        name: `DIRECT-g${number.at(-1)!}-Kites0${number}`,
        password: `Abcdefgh123456${number}`,
      }
    },
    openDirect: (number: number, name: string, password: string, isFast: boolean) =>
      begin(isFast ? 'fast' : 'slow', { number, name }, password),
    joinDirect: (number: number, name: string, password: string) =>
      begin('join', { number, name }, password),
    closeDirect: async (number: number) => {
      over = Math.max(over, number)
      direct.asked.push('close')
      if (direct.group && direct.group.number <= number) direct.group = null
    },
  }
}
