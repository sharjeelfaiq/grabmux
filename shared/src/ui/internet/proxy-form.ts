import type { ProxyReply } from '@shared/api'
import type { ProxyMode } from '@shared/facts/internet/proxy'
import { create } from 'zustand'
import { useAppStore } from '@shared/ui/app/app-store'
import { words } from '@shared/ui/common/words'

export const PROXY = {
  name: 'Proxy',
  note: 'Some offices and schools let programs into the internet only through a proxy. The person who looks after the network knows its address.',
  address: 'Address and port',
  example: 'proxy.example.com:8080',
  user: 'Name, if it needs one',
  password: 'Password, if it needs one',
  kept: 'Saved',
  secret: 'The address, name and password are kept encrypted and never appear in a log.',
  save: 'Use this proxy',
  delete: 'Delete this proxy',
}
export const IPV4 = {
  name: 'Only IPv4',
  note: 'Try this if sites open in other apps, but Grabmux does not reach them or takes very long to begin.',
}
export const TEST = {
  name: 'Connection test',
  note: 'Asks YouTube and GitHub, where new versions come from, for a very small page.',
  button: 'Test the connection',
  busy: 'Testing...',
}

export const proxyModes = (): { value: ProxyMode; label: string }[] => [
  { value: 'system', label: words.systemProxy },
  { value: 'own', label: 'Another proxy' },
  { value: 'none', label: 'No proxy' },
]

interface ProxyForm {
  saved: ProxyReply['proxy']
  /** The user has chosen an own proxy, and its address is not saved yet. */
  isTyping: boolean
  address: string
  user: string
  password: string
  problem: string | null
  isTesting: boolean
  result: { isOk: boolean; text: string } | null
  load: () => Promise<void>
  choose: (mode: ProxyMode) => void
  type: (change: Partial<Pick<ProxyForm, 'address' | 'user' | 'password'>>) => void
  save: () => Promise<void>
  delete: () => Promise<void>
  test: () => Promise<void>
}

const shown = ({ proxy, problem }: ProxyReply): Partial<ProxyForm> => {
  // What the user typed stays, to be corrected.
  if (problem) return { problem }
  const { address = '', user = '' } = proxy ?? {}
  return { saved: proxy, isTyping: false, address, user, password: '', problem: null }
}

/** The proxy in Settings. An own one counts only once its address is saved. */
export const useProxyForm = create<ProxyForm>((set, get) => ({
  saved: null,
  isTyping: false,
  address: '',
  user: '',
  password: '',
  problem: null,
  isTesting: false,
  result: null,
  load: async () => set({ ...shown(await grabmux.getProxy()), result: null }),
  choose: (proxy) => {
    const isNew = proxy === 'own' && !get().saved
    set({ isTyping: isNew, problem: null, result: null })
    if (!isNew) void useAppStore.getState().setConnection({ proxy })
  },
  type: (change) => set(change),
  save: async () => {
    const { address, user, password } = get()
    set(shown(await grabmux.saveProxy({ address, user, password: password || null })))
    set({ result: null })
    await useAppStore.getState().loadSettings()
  },
  delete: async () => {
    set({ ...shown(await grabmux.deleteProxy()), result: null })
    await useAppStore.getState().loadSettings()
  },
  test: async () => {
    set({ isTesting: true, result: null })
    set({ result: await grabmux.testConnection().finally(() => set({ isTesting: false })) })
  },
}))

export function useProxyMode(): ProxyMode {
  const isTyping = useProxyForm((state) => state.isTyping)
  const settings = useAppStore((state) => state.settings)
  return isTyping ? 'own' : (settings?.proxy ?? 'system')
}
