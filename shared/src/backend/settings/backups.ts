import { SYSTEM } from '@platform/system'
import type { BackupAddReply, BackupOpenReply, BackupSaveReply, RequestInput } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import type { BackendOptions, PickedText } from '@shared/backend/options'
import { endHints } from '@shared/backend/guide/guide-state'
import { addEntries, entriesOf } from './backup-entries'
import { addTexts, newTexts, textsForCopy } from './copied-texts'
import { readBackup, writeBackup, type Backup } from './backup-file'

/** A copy of the longest history has a few megabytes, and any file can be chosen. */
const MOST_BYTES = 32 * 1024 * 1024

type BackupOptions = Pick<
  BackendOptions,
  'settings' | 'history' | 'texts' | 'saveText' | 'pickText'
>

/** Moves the history and the settings to another device, in a file that the user keeps. */
export class Backups {
  /** The one that the user was asked about. */
  private opened: Backup | null = null

  constructor(private readonly options: BackupOptions) {}

  async save({ withTexts }: RequestInput<'backup:save'>): Promise<BackupSaveReply> {
    const { settings: store, saveText } = this.options
    const settings = store.get()
    const entries = await entriesOf(this.options)
    const madeAt = Date.now()
    const text = await writeBackup({
      ...{ madeAt, system: SYSTEM, settings, ...entries },
      endedHints: store.guide.ended,
      ...(withTexts ? textsForCopy(this.options.texts) : { texts: [], descriptions: [] }),
    })
    const day = new Date(madeAt).toISOString().slice(0, 10)
    try {
      const isSaved = await saveText(`${APP_NAME} copy ${day}.json`, text)
      return isSaved ? { status: 'ok', videos: entries.history.length } : { status: 'closed' }
    } catch {
      const message = `${SYSTEM} could not save the copy there. Choose another place.`
      return { status: 'failed', message }
    }
  }

  /** Changes nothing yet, except that hints which were answered there do not come here again. */
  async open(): Promise<BackupOpenReply> {
    this.opened = null
    let file: PickedText | null
    try {
      file = await this.options.pickText('json', MOST_BYTES)
    } catch {
      return { status: 'refused', message: 'The file could not be read. Nothing was changed.' }
    }
    if (!file) return { status: 'closed' }
    const backup = await readBackup(file.text)
    if (typeof backup === 'string') return { status: 'refused', message: backup }
    this.opened = backup
    endHints(this.options.settings, backup.endedHints)
    const { madeAt, system, history, settings, collections } = backup
    const known = history.length - this.options.history.newOnes(history).length
    const listed = new Set([...this.options.history.list(), ...history].map((one) => one.videoId))
    return {
      ...{ status: 'ok', madeAt, system, videos: history.length, known, settings },
      collections: collections.length,
      texts: newTexts(this.options.texts, backup, listed).videos,
    }
  }

  async addVideos(): Promise<BackupAddReply> {
    const { opened } = this
    this.opened = null
    if (!opened) return { added: 0, missing: 0, texts: 0 }
    const { added, missing } = await addEntries(this.options, opened)
    const { history } = this.options
    const saved = new Set(history.list().map(({ videoId }) => videoId))
    const texts = await addTexts(this.options.texts, opened, saved)
    return { added, missing, texts }
  }
}
