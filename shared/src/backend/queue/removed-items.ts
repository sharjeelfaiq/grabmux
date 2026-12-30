import type { RemovedRow } from '@shared/backend/database/removed-rows'
import type { QueueStore } from './queue-store'

/** What the user took out of the queue and can still have back. */
export class RemovedItems {
  private rows: { row: RemovedRow; goesOn: boolean }[] = []

  constructor(private readonly store: QueueStore) {}

  /** The second ones were started, so they go on when they are back. */
  take(ids: readonly number[], started: readonly number[]): void {
    const goOn = new Set(started)
    this.rows.push(...this.store.remove(ids).map((row) => ({ row, goesOn: goOn.has(row.id) })))
  }

  /** Each one gets its place again. Answers with the numbers of those that go on. */
  putBack(): number[] {
    const { rows } = this
    this.rows = []
    return rows.flatMap(({ row, goesOn }) => {
      const id = this.store.putBack(row)
      return goesOn ? [id] : []
    })
  }

  forget(): void {
    this.rows = []
  }
}
