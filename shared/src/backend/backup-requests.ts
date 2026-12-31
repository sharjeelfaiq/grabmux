import type { Handlers } from './answer-request'
import type { BackendOptions } from './options'
import { Backups } from '@shared/backend/settings/backups'
import { BackupWork } from '@shared/backend/settings/backup-work'

type Answer<N extends keyof Handlers> = Handlers[N]

/** Answers what the page asks about copies for another device and about whole backups. */
export abstract class BackupRequests {
  private readonly backups: Backups
  private readonly backupWork: BackupWork

  constructor(protected readonly options: BackendOptions) {
    this.backups = new Backups(options)
    this.backupWork = new BackupWork(options)
  }

  'backup:save': Answer<'backup:save'> = (input) => this.backups.save(input)
  'backup:open': Answer<'backup:open'> = () => this.backups.open()
  'backup:add-videos': Answer<'backup:add-videos'> = () => this.backups.addVideos()

  'backup:state': Answer<'backup:state'> = () => this.backupWork.load()
  'backup:choose-folder': Answer<'backup:choose-folder'> = ({ drive }) =>
    this.backupWork.chooseFolder(drive)
  'backup:start': Answer<'backup:start'> = async () => this.backupWork.start()
  'backup:stop': Answer<'backup:stop'> = () => this.backupWork.stop()
  'restore:open': Answer<'restore:open'> = (input) => this.backupWork.openRestore(input)
  'restore:start': Answer<'restore:start'> = async () => this.backupWork.startRestore()

  /** While a backup is made or brought back. */
  get isCopying(): boolean {
    return this.backupWork.isRunning
  }

  /** What goes on between this device and others ends with Grabmux. */
  protected async closeOthers(): Promise<void> {
    await Promise.all([this.backupWork.end(), this.options.sending.close()])
  }
}
