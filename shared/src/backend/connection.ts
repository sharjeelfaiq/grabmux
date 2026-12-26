import { CONNECTION } from '@platform/system'
import type { BackendOptions } from './options'

/** What the system says about the connection. */
export type Connection =
  | 'free'
  /** Mobile data, a phone's hotspot, or anything else that the system calls metered. */
  | 'costs-data'
  | 'none'
  /** The system does not say. Then everything works as without the setting. */
  | 'unknown'

/** Starts watching, and tells the first state soon. Answers with a function that ends it. */
export type WatchConnection = (tell: (connection: Connection) => void) => () => void

/** A download that waits for the connection must not wait for an answer that never comes. */
const FIRST_ANSWER_MS = 5000

export const TIME_OVER =
  'Android lets apps work in the background for about 6 hours a day. Open Grabmux to go on.'

/**
 * Knows whether downloads have to wait for a connection that costs no data. The connection is
 * watched only while the user wants this.
 */
export class ConnectionGuard {
  private connection: Connection = 'unknown'
  private stopWatching: (() => void) | undefined
  private firstAnswer: Promise<void> = Promise.resolve()
  private isOver = false

  constructor(
    private readonly options: Pick<BackendOptions, 'settings' | 'watchConnection'>,
    /** Called when downloads have to stop, or may go on. */
    private readonly onChange: () => void,
  ) {
    this.applySetting()
  }

  /** Called after each change of the settings. */
  applySetting(): void {
    const { onlyFreeConnection } = this.options.settings.get()
    if (onlyFreeConnection === Boolean(this.stopWatching)) return
    if (!onlyFreeConnection) {
      this.close()
      return this.onChange()
    }
    this.firstAnswer = new Promise((done) => {
      const limit = setTimeout(done, FIRST_ANSWER_MS)
      this.stopWatching = this.options.watchConnection((connection) => {
        const { hasToWait } = this
        this.connection = connection
        clearTimeout(limit)
        done()
        if (hasToWait !== this.hasToWait || hasToWait) this.onChange()
      })
    })
  }

  get hasToWait(): boolean {
    return this.isOver || this.connection === 'costs-data' || this.connection === 'none'
  }

  /** The system lets no more work go on behind other apps, whatever the connection is. */
  get isTimeOver(): boolean {
    return this.isOver
  }

  setTimeOver(isOver: boolean): void {
    if (isOver === this.isOver) return
    this.isOver = isOver
    this.onChange()
  }

  /** Nothing can be downloaded at all, also not when the user allows it. */
  get isMissing(): boolean {
    return this.isOver || this.connection === 'none'
  }

  /** Waits until the system has said something about the connection, if that matters. */
  mayDownload(): boolean | Promise<boolean> {
    if (this.isOver) return false
    return !this.stopWatching || this.firstAnswer.then(() => !this.hasToWait)
  }

  /** Why downloads wait. */
  get reason(): string {
    if (this.isOver) return TIME_OVER
    const now = this.isMissing ? 'There is no connection now.' : 'This connection can cost data.'
    return `Waiting for ${CONNECTION}. ${now}`
  }

  close(): void {
    this.stopWatching?.()
    this.stopWatching = undefined
    this.connection = 'unknown'
  }
}
