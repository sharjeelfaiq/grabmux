import { dirname } from 'node:path'
import type { HistoryList, OpenAction, RememberedList, RequestInput } from '@shared/api'
import type { NotDeleted } from '@shared/saved-api'
import { savedBytes, savedSizes } from '@platform/saving'
import { SYSTEM } from '@platform/system'
import { withShownTitle } from '@shared/facts/files/video-name'
import { toBase64 } from '@shared/backend/common/base64'
import type { HistoryStore } from '@shared/backend/database/history'
import type { RemovedRow, Which } from '@shared/backend/database/removed-rows'
import type { FailedVideos } from './failed-videos'
import type { BackendOptions, DeleteAnswer } from '@shared/backend/options'

type SavedOptions = Pick<
  BackendOptions,
  'history' | 'pictures' | 'openFile' | 'showInFolder' | 'dragFiles' | 'deleteFile'
>

/** The start is not slowed down by it. */
const TIDY_AFTER_MS = 20_000
/** More windows at once would only be in the way. */
const MOST_FOLDERS = 5

export const NOT_THERE = 'The file was moved, renamed or deleted.'
const NOT_FROM_HERE =
  'This entry came from another device, so Grabmux does not delete its file. Use Show in folder and delete it there.'
const WHY_NOT: Record<Exclude<DeleteAnswer, 'deleted'>, string> = {
  missing: NOT_THERE,
  another:
    'Another file has this name now. Grabmux deletes only the files that it saved itself. Use Show in folder to delete it.',
  refused: `${SYSTEM} did not let Grabmux delete the file. It may be open in another program. You can also use Show in folder and delete it there.`,
}

/** All at once, because a history can have thousands of files. */
async function withBytes<T extends { file: string }>(items: T[]) {
  const sizes = await savedSizes(items.map(({ file }) => file))
  return items.map((item, index) => ({ ...item, bytes: sizes[index] ?? null }))
}

type Saved = ReturnType<HistoryStore['list']>[number]
const filesOf = (item: Saved): { file: string }[] => item.files ?? [item]

/** A video that was split is there as long as one of its files is. */
async function withSizes(saved: Saved[]): Promise<HistoryList> {
  const items = saved.map(withShownTitle)
  const sizes = await savedSizes(items.flatMap((item) => filesOf(item).map(({ file }) => file)))
  let next = 0
  return items.map((item) => {
    if (!item.files) return { ...item, files: undefined, bytes: sizes[next++] ?? null }
    const files = item.files.map((one) => ({ ...one, bytes: sizes[next++] ?? null }))
    const present = files.flatMap(({ bytes }) => bytes ?? [])
    const bytes = present.length === 0 ? null : present.reduce((sum, one) => sum + one, 0)
    return { ...item, files, bytes }
  })
}

/** The list of saved videos with their pictures, and what can be done with the files. */
export class SavedVideos {
  private readonly removed: RemovedRow[] = []

  constructor(
    private readonly options: SavedOptions,
    private readonly failed: FailedVideos,
    private readonly texts: { tidy: () => void },
    closing: AbortSignal,
  ) {
    // The last ones could still be brought back when Grabmux was closed.
    const later = setTimeout(() => this.tidyTexts(), TIDY_AFTER_MS)
    closing.addEventListener('abort', () => clearTimeout(later))
  }

  /** The text of a video goes with it, but not while it can be brought back. */
  private tidyTexts(): void {
    if (this.removed.length === 0) this.texts.tidy()
  }

  list(): Promise<HistoryList> {
    return withSizes(this.options.history.list())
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
  async open(file: string | undefined, action: OpenAction): Promise<string | null> {
    if (!file || (await savedBytes(file)) === null) return NOT_THERE
    if (action === 'show') {
      this.options.showInFolder(file)
      return null
    }
    if (action === 'drag') {
      await this.options.dragFiles?.([file])
      return null
    }
    const problem = await this.options.openFile(file)
    return problem ? `${SYSTEM} could not open this file. Try Show in folder.` : null
  }

  /** Without a number, the whole history with the failed ones. */
  async remove(which?: Which): Promise<HistoryList> {
    if (which === undefined) await this.failed.remove()
    this.removed.push(...this.options.history.remove(which))
    return this.list()
  }

  /** Every file that is still there. Folders open once each, with the first file in them marked. */
  async openSeveral(input: RequestInput<'history:open-several'>): Promise<string | null> {
    const wanted = new Set(input.ids)
    const items = this.options.history.list().filter(({ id }) => wanted.has(id))
    const present = (await withBytes(items.flatMap(filesOf))).flatMap(({ file, bytes }) =>
      bytes === null ? [] : file,
    )
    if (present.length === 0) return NOT_THERE
    if (input.action === 'drag') {
      await this.options.dragFiles?.(present)
      return null
    }
    const folders = new Map([...present].reverse().map((file) => [dirname(file), file]))
    const firsts = [...folders.values()].reverse()
    for (const file of firsts.slice(0, MOST_FOLDERS)) this.options.showInFolder(file)
    return firsts.length > MOST_FOLDERS
      ? `The files are in ${firsts.length} folders. Grabmux opened the first ${MOST_FOLDERS}.`
      : null
  }

  /** Answers with those that stay, and why. The page only names the videos, never a file. */
  async deleteFiles(ids: readonly number[]): Promise<NotDeleted[]> {
    const items = new Map(this.options.history.list().map((item) => [item.id, item]))
    const stay: NotDeleted[] = []
    for (const id of ids) {
      const problem = await this.deleteOne(items.get(id))
      if (problem !== null) stay.push({ id, problem })
    }
    this.tidyTexts()
    return stay
  }

  private async deleteOne(item: Saved | undefined): Promise<string | null> {
    if (!item) return NOT_THERE
    if (item.isCopied) return NOT_FROM_HERE
    const answers = new Set<DeleteAnswer>()
    for (const { file } of filesOf(item)) {
      answers.add(await this.options.deleteFile(file, item.finishedAt))
    }
    for (const reason of ['another', 'refused'] as const) {
      if (answers.has(reason)) return WHY_NOT[reason]
    }
    if (!answers.has('deleted')) return WHY_NOT.missing
    this.options.history.remove(item.id)
    return null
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
    this.tidyTexts()
  }

  /** As an address that the window can show. */
  async picture(videoId: string): Promise<string | null> {
    const jpeg = await this.options.pictures.get(videoId)
    return jpeg && `data:image/jpeg;base64,${toBase64(jpeg)}`
  }
}
