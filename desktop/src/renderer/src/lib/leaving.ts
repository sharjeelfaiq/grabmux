import { hasMotion } from '@/lib/motion'

// React takes a closed panel away at once, and so does the app: what lies below can be used from that
// moment. Only its picture stays a little longer, above the page, where nothing can press or read it.

type Kind = 'panel' | 'question'

/** What was closed in this very moment. A panel that opens in its place takes it over. */
let closed: { dialog: HTMLDialogElement; isDeeper: boolean } | null = null

/** Call it when a dialog goes, while it is still on the page. */
export function leave(dialog: HTMLDialogElement, kind: Kind, isDeeper = false): void {
  const scrolled = [dialog, ...dialog.children].map((part) => [part, part.scrollTop] as const)
  const mine = { dialog, isDeeper }
  if (kind === 'panel') closed = mine
  queueMicrotask(() => {
    const isReplaced = kind === 'panel' && closed !== mine
    if (closed === mine) closed = null
    if (isReplaced || dialog.isConnected || !hasMotion()) return
    const ground = document.createElement('div')
    ground.className = 'leaving'
    ground.dataset['kind'] = kind
    ground.inert = true
    ground.ariaHidden = 'true'
    // Above everything, like the dialog itself.
    ground.popover = 'manual'
    // What came last in it does not come again.
    delete dialog.dataset['appears']
    ground.append(dialog)
    document.body.append(ground)
    ground.showPopover()
    for (const [part, top] of scrolled) part.scrollTop = top
    ground.onanimationend = ({ target }) => target === dialog && ground.remove()
  })
}

/** How a panel appears: by itself, or in place of another one, which may lie deeper or not. */
export function takeOver(isDeeper: boolean): 'opens' | 'deeper' | 'back' | 'changes' {
  const before = closed
  closed = null
  if (!before) return 'opens'
  if (before.isDeeper === isDeeper) return 'changes'
  return isDeeper ? 'deeper' : 'back'
}
