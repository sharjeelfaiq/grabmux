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

/**
 * Knows whether downloads have to wait for a connection that costs no data. The connection is
 * watched only while the user wants this.
 */
export class ConnectionGuard {
  private connection: Connection = 'unknown'
  private stopWatching: (() => void) | undefined
  private firstAnswer: Promise<void> = Promise.resolve()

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
    return this.connection === 'costs-data' || this.connection === 'none'
  }

  /** Nothing can be downloaded at all, also not when the user allows it. */
  get isMissing(): boolean {
    return this.connection === 'none'
  }

  /** Waits until the system has said something about the connection, if that matters. */
  mayDownload(): boolean | Promise<boolean> {
    return !this.stopWatching || this.firstAnswer.then(() => !this.hasToWait)
  }

  /** Why downloads wait. */
  get reason(): string {
    const now = this.isMissing ? 'There is no connection now.' : 'This connection can cost data.'
    return `Waiting for ${CONNECTION}. ${now}`
  }

  close(): void {
    this.stopWatching?.()
    this.stopWatching = undefined
    this.connection = 'unknown'
  }
}
