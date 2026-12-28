import type { ClientRequest, IncomingMessage } from 'node:http'
import type { RequestOptions } from 'node:https'
import { net, session } from 'electron'
import type { Fetch } from '@shared/backend/engines/releases'
import type { ConnectionPort, Reached, Way } from '@shared/backend/internet/own-connection'
import { createOwnFetch, ownRequest } from './own-request'
import { ProxyError, type Path } from './tunnel'

/** Windows can have another proxy for each site. This one stands for all of them. */
const USUAL_SITE = 'https://www.youtube.com/'
const TIME_LIMIT_MS = 20_000

type OwnRequest = (
  options: RequestOptions,
  callback: (answer: IncomingMessage) => void,
) => ClientRequest | undefined

/**
 * How Grabmux itself goes to the internet. Chromium does it for the proxy of Windows and for none. It
 * knows no SOCKS proxy with a password and cannot leave out IPv6, so the rest is done here.
 */
export class Connection implements ConnectionPort {
  /** Set while Chromium cannot do it. */
  private path: Path | undefined
  private isHandled = false
  private readonly own = createOwnFetch(() => this.path ?? { proxy: null, onlyIPv4: false })

  readonly fetch: Fetch = async (address, init) =>
    this.path ? this.own(address, init) : net.fetch(address, init)

  /** For electron-updater, which makes requests of its own. Undefined while Chromium does it. */
  readonly request: OwnRequest = (options, callback) =>
    this.path && ownRequest(this.path, options, callback)

  async use(way: Way): Promise<void> {
    const mode = way.proxy === null ? 'direct' : 'system'
    for (const one of [session.defaultSession, updaterSession()]) {
      await one.setProxy({ mode })
      await one.closeAllConnections()
    }
    this.path = await this.pathOf(way)
    this.handlePictures(this.path !== undefined)
  }

  async systemProxy(): Promise<string | null> {
    // Like "PROXY proxy.example.com:8080; DIRECT"
    const [first = ''] = (await session.defaultSession.resolveProxy(USUAL_SITE)).split(';')
    const [, kind = '', place] = /^(PROXY|HTTPS|SOCKS5?) (\S+)$/.exec(first.trim()) ?? []
    if (!place) return null
    const scheme = { PROXY: 'http', HTTPS: 'https', SOCKS: 'socks4', SOCKS5: 'socks5h' }[kind]
    return `${scheme}://${place}`
  }

  async reach(address: string): Promise<Reached> {
    try {
      const signal = AbortSignal.timeout(TIME_LIMIT_MS)
      const { status } = await this.fetch(address, { signal })
      return status === 407 ? 'proxy-login' : status < 400 ? 'yes' : 'no'
    } catch (error) {
      if (error instanceof ProxyError) return error.reason
      const { message } = error as Error
      if (/PROXY_AUTH|407/.test(message)) return 'proxy-login'
      return /ERR_(PROXY|TUNNEL|SOCKS)/.test(message) ? 'no-proxy' : 'no'
    }
  }

  private async pathOf({ proxy, onlyIPv4 }: Way): Promise<Path | undefined> {
    if (proxy !== 'system') return proxy || onlyIPv4 ? { proxy, onlyIPv4 } : undefined
    // Behind a proxy, only the proxy itself decides about IPv6.
    const isDirect = onlyIPv4 && (await this.systemProxy()) === null
    return isDirect ? { proxy: null, onlyIPv4 } : undefined
  }

  /** The pictures that the window loads from the sites. */
  private handlePictures(isOwn: boolean): void {
    const { protocol } = session.defaultSession
    if (this.isHandled) protocol.unhandle('https')
    this.isHandled = isOwn
    if (!isOwn) return
    protocol.handle('https', ({ url, signal }) => this.own(url, { signal }))
  }
}

/** The one that electron-updater uses. */
const updaterSession = () => session.fromPartition('electron-updater', { cache: false })
