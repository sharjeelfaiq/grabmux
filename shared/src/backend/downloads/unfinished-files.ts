import { rm } from 'node:fs/promises'
import { dirname } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import type { QueueState, UnfinishedList } from '@shared/api'
import type { UnfinishedDownload, UnfinishedStore } from '@shared/backend/database/unfinished'
import { withoutName, withShownTitle } from '@shared/facts/files/video-name'
import { isInQueue } from '@shared/backend/queue/queue-store'
import { folderExists, sizeOf } from '@shared/backend/files/folders'
import { isRecording } from '@shared/backend/live/recordings'

const REMOVE = { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }

/** Deletes partial files. The entry goes last, so files that stayed can be deleted later. */
export async function discard(store: UnfinishedStore, workFolder: string): Promise<void> {
  await rm(workFolder, REMOVE)
  store.forget(workFolder)
}

/** Downloads that stopped before the end and are neither running nor in the queue. */
export async function listUnfinished(
  store: UnfinishedStore,
  { items }: QueueState,
  activeFolder: string | undefined,
): Promise<UnfinishedList> {
  const queued = items.filter(isInQueue)
  const isQueued = ({ videoId, quality }: UnfinishedDownload) =>
    queued.some(
      (item) =>
        item.videoId === videoId &&
        isDeepStrictEqual(withoutName(item.quality), withoutName(quality)),
    )
  const list: UnfinishedList = []
  for (const item of store.list()) {
    const { folder, ...shown } = withShownTitle(item)
    if (folder === activeFolder || isQueued(item)) continue
    const bytes = await sizeOf(folder).catch(() => null)
    if (bytes !== null) {
      const isStream = await isRecording(folder)
      list.push({ ...shown, bytes, ...(isStream && { isRecording: true as const }) })
    }
    // If the save folder is missing too, its drive may only be unplugged.
    else if (await folderExists(dirname(folder))) store.forget(folder)
  }
  return list
}

export async function deleteUnfinished(
  store: UnfinishedStore,
  id: number,
  activeFolder: string | undefined,
): Promise<void> {
  const item = store.list().find((item) => item.id === id)
  if (item && item.folder !== activeFolder) await discard(store, item.folder)
}
