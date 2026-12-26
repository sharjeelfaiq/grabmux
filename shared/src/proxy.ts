import { z } from 'zod'

/** The proxy of the system, one that the user typed, or none. */
export const proxyModeSchema = z.enum(['system', 'own', 'none'])
export type ProxyMode = z.infer<typeof proxyModeSchema>

/** What the page knows about the own proxy. The password never reaches it. */
export const ownProxySchema = z.object({
  address: z.string(),
  user: z.string(),
  hasPassword: z.boolean(),
})

export interface Proxy {
  kind: 'http' | 'https' | 'socks5'
  host: string
  port: number
  user: string
  password: string
}

const ADDRESS =
  /^(?:(https?|socks5)h?:\/\/)?(?:([^\s:@/]*)(?::([^\s@/]*))?@)?(\[[\da-f:.]+\]|[a-z\d](?:[\w.-]*[a-z\d])?):(\d{1,5})\/?$/i

const decoded = (text = ''): string => {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}

/** Reads "proxy.example.com:8080", also with http://, https:// or socks5:// and a name before it. */
export function readProxy(text: string): Proxy | undefined {
  const [, kind = 'http', user, password, host = '', digits] = ADDRESS.exec(text.trim()) ?? []
  const port = Number(digits)
  if (!host || port < 1 || port > 65_535) return undefined
  return {
    ...{ kind: kind.toLowerCase() as Proxy['kind'], host, port },
    ...{ user: decoded(user), password: decoded(password) },
  }
}

/** Without the name and the password. */
export const addressOf = ({ kind, host, port }: Proxy): string => `${kind}://${host}:${port}`

/** As programs want it. SOCKS proxies also look up the names of the sites. */
export function proxyUrl(proxy: Proxy): string {
  const { kind, host, port, user, password } = proxy
  const login =
    user || password ? `${encodeURIComponent(user)}:${encodeURIComponent(password)}@` : ''
  return `${kind === 'socks5' ? 'socks5h' : kind}://${login}${host}:${port}`
}
