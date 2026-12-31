import { WEBSITE } from '@shared/app-info'

/** An address of a home network. Grabmux sends to no other one, and answers no other one. */
export function isAtHome(host: string): boolean {
  const [, ...parts] = /^(?:::ffff:)?(\d+)\.(\d+)\.(\d+)\.(\d+)$/i.exec(host) ?? []
  const [a, b, c, d] = parts.map(Number)
  if (a === undefined || b === undefined || [a, b, c, d].some((part) => part! > 255)) return false
  // Some programs read a number that begins with 0 in another way.
  if (parts.some((part) => /^0./.test(part))) return false
  return (
    a === 10 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254)
  )
}

/** The Wi-Fi of its own that a phone makes for one transfer. Its password is never stored or logged. */
export interface Network {
  name: string
  password: string
}

/** Where a device waits, and the fingerprint of its certificate, which is no secret. */
export interface Target {
  /** In the home network. There may be none if it has a network of its own. */
  hosts: string[]
  port: number
  pin: string
  network?: Network
}

const PAGE = `${WEBSITE}/connect#`
/** A page of the website that Grabmux opens on Android. A browser never sends what stands behind "#". */
export const addressFor = ({ hosts, port, pin, network }: Target): string =>
  `${PAGE}${[hosts.join(','), port, pin, ...(network ? [network.name, network.password] : [])].join('/')}`

const BEGINNING = /^(?:https:\/\/grabmux\.app\/connect#|grabmux:\/\/connect\/)/
/** The network has the strict form that Grabmux gives it, so a website cannot name an ordinary Wi-Fi. */
const CODE =
  /^([\d.,]{0,70})\/([1-9]\d{3,4})\/([0-9a-f]{64})(?:\/(DIRECT-[A-Za-z0-9]{2}-[A-Za-z0-9]{8})\/([A-Za-z0-9]{16}))?$/

/** Whether it begins like a code. A newer version may have made it in a form that this one cannot read. */
export const isCode = (address: string): boolean => BEGINNING.test(address)

/** Any website can open such an address. It can only make Grabmux ask the user. */
export function targetIn(address: string): Target | undefined {
  if (!isCode(address)) return undefined
  const [, places = '', port, pin, name, password] = CODE.exec(address.replace(BEGINNING, '')) ?? []
  if (!pin || Number(port) > 65_535) return undefined
  const network = name && password ? { name, password } : undefined
  const hosts = places === '' && network ? [] : places.split(',')
  if (hosts.length > 4 || !hosts.every(isAtHome)) return undefined
  return { hosts, port: Number(port), pin, ...(network && { network }) }
}
