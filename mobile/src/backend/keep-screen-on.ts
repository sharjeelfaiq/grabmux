import native from '../../modules/grabmux-engine/sending'

type Work = 'sending' | 'backup'

/** What needs it now. The two can run at the same time, and the first one to end must not take it from the other. */
const needed = new Set<Work>()

/** Android stops connections and copies soon after the screen goes dark. */
export function keepScreenOn(work: Work, isNeeded: boolean): void {
  const wasOn = needed.size > 0
  if (isNeeded) needed.add(work)
  else needed.delete(work)
  const isOn = needed.size > 0
  if (isOn !== wasOn) void native.keepScreenOn(isOn).catch(() => undefined)
}
