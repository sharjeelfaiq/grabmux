import engine from '../../../modules/grabmux-engine'

let problem: string | null = null
const listeners = new Set<() => void>()
const set = (text: string | null) => {
  problem = text
  for (const listener of listeners) listener()
}

engine.addListener('onInstallProblem', ({ problem: reason }) =>
  set(
    reason === 'cancelled'
      ? 'The new version was not installed. Grabmux keeps working as it is.'
      : 'Android could not install the new version. Grabmux keeps working as it is.',
  ),
)

/** Why Android did not install a new version. */
export const installProblem = {
  get: () => problem,
  clear: () => set(null),
  subscribe: (listener: () => void) => {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  },
}
