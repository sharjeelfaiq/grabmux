import type { HistoryList, RequestInput } from '@shared/api'
import { savedBytes } from '@platform/saving'
import { SYSTEM } from '@platform/system'
import { toBase64 } from './base64'
import type { BackendOptions } from './options'

type SavedOptions = Pick<BackendOptions, 'history' | 'pictures' | 'openFile' | 'showInFolder'>

/** The list of saved videos with their pictures, and what can be done with the files. */
export class SavedVideos {
  constructor(private readonly options: SavedOptions) {}

  list(): Promise<HistoryList> {
    return Promise.all(
      this.options.history
        .list()
        .map(async (item) => ({ ...item, isMissing: (await savedBytes(item.file)) === null })),
    )
  }

  async openFromList({ id, action }: RequestInput<'history:open'>): Promise<string | null> {
    return this.open(this.options.history.list().find((item) => item.id === id)?.file, action)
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

  async remove(id: number): Promise<HistoryList> {
    this.options.history.remove(id)
    this.options.pictures.prune()
    return this.list()
  }

  async clear(): Promise<HistoryList> {
    this.options.history.clear()
    this.options.pictures.prune()
    return this.list()
  }

  /** As an address that the window can show. */
  async picture(videoId: string): Promise<string | null> {
    const jpeg = await this.options.pictures.get(videoId)
    return jpeg && `data:image/jpeg;base64,${toBase64(jpeg)}`
  }
}
