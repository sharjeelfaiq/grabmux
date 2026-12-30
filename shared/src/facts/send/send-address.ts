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

/** Where a PC is, and the fingerprint of its certificate. None of it is a secret. */
export interface Target {
  hosts: string[]
  port: number
  pin: string
}

const PAGE = `${WEBSITE}/connect#`
/** A page of the website that Grabmux opens on Android. A browser never sends what stands behind "#". */
export const addressFor = ({ hosts, port, pin }: Target): string =>
  `${PAGE}${[hosts.join(','), port, pin].join('/')}`

/** Any website can open such an address. It can only make Grabmux ask the user. */
export function targetIn(address: string): Target | undefined {
  const [, text] =
    /^(?:https:\/\/grabmux\.app\/connect#|grabmux:\/\/connect\/)(.+)$/.exec(address) ?? []
  const [, hosts, port, pin] = /^([\d.,]{7,70})\/(\d{4,5})\/([0-9a-f]{64})$/.exec(text ?? '') ?? []
  const target = { hosts: (hosts ?? '').split(','), port: Number(port), pin: pin ?? '' }
  const isUsable = pin && target.port <= 65_535 && target.hosts.every(isAtHome)
  return isUsable && target.hosts.length <= 4 ? target : undefined
}
