import type { RequestInput } from '@shared/api'
import { canTryAgain } from '@shared/facts/problems/failures'
import type { DownloadQueue } from './download-queue'
import type { QueueStore, SavedQueueItem } from './queue-store'

/** What the user does with a whole list of videos in the queue. */
export class QueueGroups {
  constructor(
    private readonly store: QueueStore,
    private readonly queue: DownloadQueue,
    /** Stops the running download if it is this one. It waits again, or is taken out. */
    private readonly stop: (id: number, andRemove: boolean) => Promise<void>,
  ) {}

  async change({ groupId, action }: RequestInput<'queue:group'>): Promise<void> {
    switch (action) {
      case 'pause':
        this.queue.setPaused(groupId, true)
        return this.stopRunning(groupId, false)
      case 'start':
        return this.start(groupId, [])
      case 'retry':
        return this.start(groupId, this.items(groupId).filter(canBeTriedAgain))
      case 'remove':
        this.remove(groupId)
        return this.stopRunning(groupId, true)
      default:
        return this.queue.move({ groupId }, action)
    }
  }

  private items(groupId: number): SavedQueueItem[] {
    return this.store.list().filter((item) => item.groupId === groupId)
  }

  private start(groupId: number, failed: readonly SavedQueueItem[]): void {
    this.queue.waitAgain(...failed.map(({ id }) => id))
    this.queue.setPaused(groupId, false)
    const waiting = this.items(groupId).filter(({ state }) => state === 'waiting')
    if (waiting.length > 0) this.queue.startOnly(...waiting.map(({ id }) => id))
  }

  /** What was saved already stays counted for as long as the user can take this back. */
  private remove(groupId: number): void {
    const open = this.items(groupId).filter(({ state }) => state !== 'done')
    this.queue.remove(open.map(({ id }) => id))
    this.queue.setPaused(groupId, false)
  }

  private async stopRunning(groupId: number, andRemove: boolean): Promise<void> {
    const running = this.items(groupId).find(({ state }) => state === 'running')
    if (running) await this.stop(running.id, andRemove)
  }
}

const canBeTriedAgain = ({ state, failure }: SavedQueueItem): boolean =>
  state === 'failed' && canTryAgain(failure ?? 'unknown')
