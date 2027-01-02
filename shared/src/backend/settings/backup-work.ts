import { driveOf } from '@platform/saving'
import type { BackupWorkState, RequestInput, RestoreReply } from '@shared/api'
import { backUp, folderProblem, NOT_FOUND, type BackupOptions, type Tell } from './folder-backup'
import { Restore } from './restore'

type Work = Omit<BackupWorkState, 'folder' | 'drive' | 'lastAt'>

const NOTHING_YET = {
  ...{ what: 'backup', step: 'idle', title: null, problem: null },
  ...{ done: 0, all: 0, bytes: 0, total: 0, copied: 0, there: 0, gone: 0 },
  ...{ tooLarge: 0, refused: 0, unread: 0, missing: 0 },
} as const satisfies Work

const NOT_DONE = 'This did not work. Try again.'

/** One backup or restore at a time, and how far it is. The page asks for that, also after it was closed. */
export class BackupWork {
  private work: Work = NOTHING_YET
  private drive: BackupWorkState['drive'] = null
  private stopper: AbortController | undefined
  private running: Promise<void> = Promise.resolve()
  private readonly restore: Restore

  constructor(private readonly options: BackupOptions) {
    this.restore = new Restore(options)
  }

  get isRunning(): boolean {
    return this.stopper !== undefined
  }

  state(): BackupWorkState {
    const { backupFolder: folder, lastBackupAt: lastAt } = this.options.settings
    return { ...this.work, folder, drive: this.drive, lastAt }
  }

  /** The same, after a look at where the folder is now. */
  async load(): Promise<BackupWorkState> {
    const { backupFolder } = this.options.settings
    // Until the work ends, the page asks each second and the folder stays the same.
    if (this.isRunning) return this.state()
    this.drive = backupFolder === null ? null : await driveOf(backupFolder)
    return this.state()
  }

  /** A folder that cannot be used is not kept, and the page hears why. */
  async chooseFolder(isInDrive = false): Promise<BackupWorkState> {
    const { settings, backup } = this.options
    if (this.isRunning || !backup?.target) return this.state()
    const { target } = backup
    const folder = await (isInDrive ? target.folderInDrive() : target.pick(settings.backupFolder))
    // Whoever closes the picker has changed nothing. Drive can be gone since the button was shown.
    if (folder === null && !isInDrive) return this.state()
    const problem = folder === null ? NOT_FOUND : await folderProblem(this.options, target, folder)
    if (this.isRunning) return this.state()
    this.work = { ...NOTHING_YET, ...(problem && { step: 'failed', problem }) }
    if (problem === null && folder !== settings.backupFolder) {
      settings.backupFolder = folder
      // The last backup is in the other one.
      settings.lastBackupAt = null
    }
    return this.load()
  }

  start(): BackupWorkState {
    const { settings, backup } = this.options
    const { target } = backup ?? {}
    const { backupFolder: folder } = settings
    if (!target || folder === null) return this.state()
    return this.run('backup', async (signal, tell) => {
      const problem = await backUp(this.options, target, folder, signal, tell)
      if (problem === null && !signal.aborted) settings.lastBackupAt = Date.now()
      return problem
    })
  }

  async openRestore({ more }: RequestInput<'restore:open'>): Promise<RestoreReply> {
    return this.isRunning ? { status: 'closed' } : this.restore.open(more)
  }

  startRestore(): BackupWorkState {
    return this.run('restore', (signal, tell) => this.restore.start(signal, tell))
  }

  /** What is complete stays. With nothing running, the backup that was opened is forgotten. */
  async stop(): Promise<BackupWorkState> {
    await this.end()
    return this.state()
  }

  /** The same for the end of Grabmux, when the database can be closed already. */
  async end(): Promise<void> {
    this.stopper?.abort()
    await this.running
    this.restore.forget()
  }

  private run(
    what: BackupWorkState['what'],
    work: (signal: AbortSignal, tell: Tell) => Promise<string | null>,
  ): BackupWorkState {
    if (this.isRunning) return this.state()
    const { signal } = (this.stopper = new AbortController())
    this.work = { ...NOTHING_YET, what, step: 'looking' }
    const tell: Tell = (change) => (this.work = { ...this.work, ...change })
    this.options.backup?.keepAwake(true)
    this.running = work(signal, tell)
      .catch(() => (signal.aborted ? null : NOT_DONE))
      .then((problem) => {
        const { step, done, all } = this.work
        const isStopped = signal.aborted && (step === 'looking' || done < all)
        const end = problem !== null ? 'failed' : isStopped ? 'stopped' : 'done'
        tell({ step: end, title: null, problem })
      })
      .finally(() => {
        this.stopper = undefined
        this.options.backup?.keepAwake(false)
      })
    return this.state()
  }
}
