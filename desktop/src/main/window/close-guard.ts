import type { BrowserWindow } from 'electron'
import type { WhenClosed } from '@shared/api'

interface Work {
  readonly isDownloading: boolean
  /** A backup is made or brought back. */
  readonly isCopying: boolean
  stopEverything(): Promise<void>
}

/** 'stay' goes back to the window, as if nothing had been pressed. */
export type CloseAnswer = 'hide' | 'exit' | 'stay'

interface Wishes {
  /** What Settings say about the close button. */
  whenClosed: () => WhenClosed
  ask: () => Promise<CloseAnswer>
}

/**
 * Asks what the close button means, unless the user has said it for good, and stops all programs
 * before the window closes. Answers with a function that ends Grabmux without this question. A
 * running download or backup is always asked about.
 */
export function askBeforeClosing(
  window: Pick<BrowserWindow, 'on' | 'close' | 'hide'>,
  work: Work,
  { whenClosed, ask }: Wishes,
): () => void {
  let state: 'open' | 'asking' | 'ready' = 'open'
  let isLeaving = false
  const answer = async (): Promise<CloseAnswer> => {
    const wish = isLeaving ? 'exit' : whenClosed()
    if (wish === 'hide') return wish
    return wish === 'ask' || work.isDownloading || work.isCopying ? ask() : wish
  }
  window.on('close', (event) => {
    if (state === 'ready') return
    event.preventDefault()
    if (state === 'asking') return
    state = 'asking'
    void (async () => {
      const wish = await answer().catch(() => 'stay' as const)
      if (wish !== 'exit') {
        state = 'open'
        isLeaving = false
        if (wish === 'hide') window.hide()
        return
      }
      await work.stopEverything().catch(() => undefined)
      state = 'ready'
      window.close()
    })()
  })
  return () => (isLeaving = true)
}

const ANSWERS: CloseAnswer[] = ['hide', 'exit', 'stay']
export const answerOf = (button: number): CloseAnswer => ANSWERS[button] ?? 'stay'

/** What the user is asked then. The buttons stand in the order of the answers. */
export const closeQuestion = (work: 'none' | 'download' | 'recording' | 'copying') => ({
  ...{
    none: {
      message: 'Keep Grabmux running?',
      detail:
        'In the background it can still record a planned stream or start downloads at the time that you chose. You find it with the hidden icons beside the clock.',
    },
    download: {
      message: 'A download is still running.',
      detail:
        'In the background it goes on. If you exit, it stops, and you can continue it next time.',
    },
    recording: {
      message: 'A live stream is being recorded.',
      detail:
        'In the background the recording goes on. If you exit, it ends, and Grabmux saves it first.',
    },
    copying: {
      message: 'Your videos are still being copied.',
      detail:
        'In the background this goes on. If you exit, it stops. What is copied stays, and next time you can go on in Settings.',
    },
  }[work],
  buttons: ['Keep running', 'Exit', 'Cancel'],
  defaultId: 0,
  cancelId: 2,
})
