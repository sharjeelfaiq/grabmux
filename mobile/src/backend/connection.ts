import type { ConnectionPort } from '@shared/backend/internet/own-connection'
import engine from '../../modules/grabmux-engine'

const NO_PROXY = { host: '', port: 0, user: '', password: '' }

/** How the app itself goes to the internet. All of it is in Internet.kt. */
export const connectionPort: ConnectionPort = {
  use: ({ proxy, onlyIPv4 }) => {
    const { host, port, user, password } = typeof proxy === 'object' && proxy ? proxy : NO_PROXY
    const mode = proxy === 'system' ? proxy : (proxy?.kind ?? 'none')
    return engine.setConnection(mode, host, port, user, password, onlyIPv4)
  },
  systemProxy: () => engine.systemProxy(),
  reach: (address) => engine.reach(address),
}
