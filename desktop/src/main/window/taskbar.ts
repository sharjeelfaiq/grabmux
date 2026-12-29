import type { BrowserWindow } from 'electron'
import type { DownloadEvent, QueueState } from '@shared/api'

type TaskbarWindow = Pick<BrowserWindow, 'setProgressBar' | 'isFocused' | 'on' | 'once'>

/**
 * The line on the button of Grabmux in the taskbar. It shows how far a download is, is red after a failure that nobody
 * has seen yet, and yellow while a queue that was running is paused.
 */
export class TaskbarLine {
  private window: TaskbarWindow | undefined
  /** Of the download that runs. Null without a known size, and undefined without a download. */
  private percent: number | null | undefined
  private hasFailed = false
  private wasRunning = false
  private isPaused = false

  /** A new window has a new button. */
  follow(window: TaskbarWindow): void {
    this.window = window
    window.on('focus', () => {
      this.hasFailed = false
      this.draw()
    })
    window.once('closed', () => (this.window = undefined))
    this.draw()
  }

  hear(event: DownloadEvent): void {
    this.percent = event.type === 'progress' ? event.progress.percent : undefined
    // Whoever has Grabmux in front sees it there.
    if (event.type === 'failed' && !this.window?.isFocused()) this.hasFailed = true
    this.draw()
  }

  hearQueue({ isRunning, items, hold }: QueueState): void {
    const isWaiting = items.some(({ state }) => state === 'waiting')
    // Videos that were only put aside for later are no pause.
    this.isPaused = isWaiting && !isRunning && (hold !== null || this.wasRunning || this.isPaused)
    this.wasRunning = isRunning
    this.draw()
  }

  private draw(): void {
    const { percent, hasFailed, isPaused } = this
    const share = typeof percent === 'number' ? percent / 100 : 1
    if (hasFailed) return this.window?.setProgressBar(share, { mode: 'error' })
    // Without a known size, Windows only shows that something is going on.
    if (percent === null) return this.window?.setProgressBar(2, { mode: 'indeterminate' })
    if (percent !== undefined) return this.window?.setProgressBar(share, { mode: 'normal' })
    if (isPaused) return this.window?.setProgressBar(1, { mode: 'paused' })
    this.window?.setProgressBar(-1)
  }
}

/** Of this app. */
export const taskbar = new TaskbarLine()
