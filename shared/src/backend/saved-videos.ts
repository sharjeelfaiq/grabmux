import type { HistoryList, RememberedList, RequestInput } from '@shared/api'
import { savedBytes } from '@platform/saving'
import { SYSTEM } from '@platform/system'
import { toBase64 } from './base64'
import type { HistoryStore } from './database/history'
import type { RemovedRow } from './database/removed-rows'
import type { FailedVideos } from './failed-videos'
import type { BackendOptions } from './options'

type SavedOptions = Pick<BackendOptions, 'history' | 'pictures' | 'openFile' | 'showInFolder'>

const withBytes = <T extends { file: string }>(items: T[]) =>
  Promise.all(items.map(async (item) => ({ ...item, bytes: await savedBytes(item.file) })))

/** The same for a video that was split. It is there as long as one of its files is. */
async function withFiles(item: ReturnType<HistoryStore['list']>[number]) {
  if (!item.files) return { ...item, files: undefined, bytes: await savedBytes(item.file) }
  const files = await withBytes(item.files)
  const present = files.flatMap(({ bytes }) => bytes ?? [])
  const bytes = present.length === 0 ? null : present.reduce((sum, one) => sum + one, 0)
  return { ...item, files, bytes }
}

/** The list of saved videos with their pictures, and what can be done with the files. */
export class SavedVideos {
  private readonly removed: RemovedRow[] = []

  constructor(
    private readonly options: SavedOptions,
    private readonly failed: FailedVideos,
  ) {}

  list(): Promise<HistoryList> {
    return Promise.all(this.options.history.list().map(withFiles))
  }

  remembered(): Promise<RememberedList> {
    return withBytes(this.options.history.remembered())
  }

  async openRemembered(input: RequestInput<'remembered:open'>): Promise<string | null> {
    const { videoId, action } = input
    const videos = this.options.history.remembered()
    return this.open(videos.find((one) => one.videoId === videoId)?.file, action)
  }

  forgetRemembered(): Promise<RememberedList> {
    this.options.history.forgetRemembered()
    return this.remembered()
  }

  async openFromList(input: RequestInput<'history:open'>): Promise<string | null> {
    const { id, action, index } = input
    const item = this.options.history.list().find((item) => item.id === id)
    if (!item?.files) return this.open(item?.file, action)
    if (index !== undefined) return this.open(item.files[index]?.file, action)
    const files = await withBytes(item.files)
    return this.open(files.find(({ bytes }) => bytes !== null)?.file, action)
  }

  /** Answers with a problem or null. */
  async open(file: string | undefined, action: 'open' | 'show'): Promise<string | null> {
    if (!file || (await savedBytes(file)) === null) return 'The file was moved, renamed or deleted.'
    if (action === 'show') {
      this.options.showInFolder(file)
      return null
    }
    const problem = await this.options.openFile(file)
    return problem ? `${SYSTEM} could not open this file. Try Show in folder.` : null
  }

  /** Without a number, the whole history with the failed ones. */
  async remove(id?: number): Promise<HistoryList> {
    if (id === undefined) await this.failed.remove()
    this.removed.push(...this.options.history.remove(id))
    return this.list()
  }

  /** Brings back what was removed since the last call of forgetRemoved. */
  async restore(): Promise<HistoryList> {
    this.options.history.restore(this.removed.splice(0))
    this.failed.restore()
    return this.list()
  }

  /** From now on it is gone for good. */
  forgetRemoved(): void {
    this.removed.length = 0
    this.failed.forgetRemoved()
  }

  /** As an address that the window can show. */
  async picture(videoId: string): Promise<string | null> {
    const jpeg = await this.options.pictures.get(videoId)
    return jpeg && `data:image/jpeg;base64,${toBase64(jpeg)}`
  }
}
