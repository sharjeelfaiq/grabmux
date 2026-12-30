import { rename, rm, stat } from 'node:fs/promises'
import type { RequestInput } from '@shared/api'
import type { ProxyReply } from '@shared/messages/connection'
import { addressOf, proxyUrl, readProxy, type Proxy } from '@shared/facts/internet/proxy'
import type { SettingsStore } from '@shared/backend/database/settings'
import type { Program, Programs } from '@shared/backend/engines/programs'
import type { SecretFiles } from '@shared/backend/sign-in/session-store'

/** How requests go out. "system" leaves it to Windows or Android, and null means directly. */
export interface Way {
  proxy: Proxy | 'system' | null
  onlyIPv4: boolean
}

/** Whether a site answered, and what was in the way if not. */
export type Reached = 'yes' | 'no' | 'no-proxy' | 'proxy-login'

/** What each app does with it for its own requests, such as updates and pictures. */
export interface ConnectionPort {
  use: (way: Way) => void | Promise<void>
  /** The proxy that the system uses for sites, as an address. Null for none. */
  systemProxy: () => Promise<string | null>
  reach: (address: string) => Promise<Reached>
}

const ENV = ['http_proxy', 'https_proxy', 'all_proxy']
/** Some programs look for the large names, some for the small ones. */
const everywhere = (address: string): Record<string, string> =>
  Object.fromEntries(
    ENV.flatMap((name) => [name, name.toUpperCase()]).map((name) => [name, address]),
  )

/** Updates come from GitHub, and YouTube stands for the sites. Neither hears more than this. */
const TESTS = [
  { name: 'YouTube', address: 'https://www.youtube.com/generate_204' },
  { name: 'GitHub', address: 'https://github.com/robots.txt' },
] as const

const REMOVE = { force: true, maxRetries: 5, retryDelay: 100 }

/** The proxy and IPv4, for yt-dlp and for the requests of the app itself. */
export class OwnConnection {
  private way: Way | undefined
  private used: Promise<void> | undefined

  constructor(
    private readonly settings: SettingsStore,
    private readonly port: ConnectionPort,
    private readonly secrets: SecretFiles,
    /** Encrypted, because a proxy can have a name and a password. */
    private readonly file: string,
  ) {}

  /** Call it at the start, and when a setting has changed. */
  apply(): Promise<void> {
    this.used = this.findWay().then((way) => {
      if (JSON.stringify(way) === JSON.stringify(this.way)) return
      this.way = way
      return this.port.use(way)
    })
    return this.used
  }

  /** The same programs, told which way to go. */
  async programs(load: () => Promise<Programs>): Promise<Programs> {
    const [programs] = await Promise.all([load(), this.used ?? this.apply()])
    const connection = await this.forPrograms()
    return { ...programs, ytDlp: { ...programs.ytDlp, connection } }
  }

  get = async (): Promise<ProxyReply> => this.reply(await this.saved())

  async save({ address, user, password }: RequestInput<'proxy:save'>): Promise<ProxyReply> {
    const before = await this.saved()
    const typed = readProxy(address)
    if (!typed) {
      return this.reply(before, 'Write the address like proxy.example.com:8080, with its port.')
    }
    // A password goes to no other proxy than the one that it was typed for.
    const kept = before?.host === typed.host ? before.password : ''
    const proxy: Proxy = {
      ...typed,
      // The name and password can also stand in the address itself.
      user: user || typed.user,
      password: password ?? (typed.password || kept),
    }
    try {
      const partial = `${this.file}.partial`
      await this.secrets.write(partial, JSON.stringify(proxy))
      await rename(partial, this.file)
    } catch {
      return this.reply(before, 'The address could not be saved. Try again.')
    }
    this.settings.set({ proxy: 'own' })
    await this.apply()
    return this.reply(proxy)
  }

  async delete(): Promise<ProxyReply> {
    await rm(this.file, REMOVE)
    if (this.settings.get().proxy === 'own') this.settings.set({ proxy: 'system' })
    await this.apply()
    return this.reply(null)
  }

  async test(): Promise<{ isOk: boolean; text: string }> {
    await (this.used ?? this.apply())
    const answers = await Promise.all(TESTS.map(({ address }) => this.port.reach(address)))
    if (answers.includes('proxy-login')) {
      return { isOk: false, text: 'The proxy did not accept the name and password.' }
    }
    if (answers.every((answer) => answer === 'yes')) return { isOk: true, text: 'It works.' }
    if (answers.includes('no-proxy')) {
      return { isOk: false, text: 'The proxy does not answer, or refuses. Check its address.' }
    }
    const silent = TESTS.filter((_, place) => answers[place] !== 'yes').map(({ name }) => name)
    return { isOk: false, text: `No answer from ${silent.join(' and ')}.` }
  }

  /** Whether the internet is there. One site is enough, because the other may have a bad day. */
  async isThere(): Promise<boolean> {
    await (this.used ?? this.apply())
    // YouTube is asked last, because it counts requests.
    for (const { address } of [...TESTS].reverse()) {
      if ((await this.port.reach(address)) === 'yes') return true
    }
    return false
  }

  private async findWay(): Promise<Way> {
    const { proxy: mode, onlyIPv4 } = this.settings.get()
    if (mode !== 'own') return { proxy: mode === 'none' ? null : 'system', onlyIPv4 }
    const proxy = await this.saved()
    // It cannot be read after a new installation of Windows, for example. Settings then shows that
    // there is none.
    if (!proxy) this.settings.set({ proxy: 'system' })
    return { proxy: proxy ?? 'system', onlyIPv4 }
  }

  private async forPrograms(): Promise<NonNullable<Program['connection']>> {
    const { proxy, onlyIPv4 } = this.way ?? { proxy: 'system', onlyIPv4: false }
    const address =
      proxy === 'system' ? await this.port.systemProxy() : proxy ? proxyUrl(proxy) : ''
    return {
      args: [
        ...(onlyIPv4 ? ['--force-ipv4'] : []),
        // Without it, yt-dlp would look into the settings of Windows.
        ...(address === '' ? ['--proxy', ''] : []),
      ],
      // The address can have a password in it, and arguments can be seen by every program.
      env: address === null ? {} : everywhere(address),
    }
  }

  private async saved(): Promise<Proxy | null> {
    if (!(await stat(this.file).catch(() => null))) return null
    try {
      return JSON.parse(await this.secrets.read(this.file)) as Proxy
    } catch {
      return null
    }
  }

  private reply(proxy: Proxy | null, problem: string | null = null): ProxyReply {
    const own = proxy && {
      ...{ address: addressOf(proxy), user: proxy.user, hasPassword: proxy.password !== '' },
    }
    return { proxy: own, problem }
  }
}
