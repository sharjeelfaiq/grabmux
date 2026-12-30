import { HistoryStore } from '@shared/backend/database/history'
import { QueueStore } from '@shared/backend/queue/queue-store'
import engine from '../../modules/grabmux-engine'
import { openDatabase } from '../../src/backend/open-database'
import { check, test } from './harness'

export const MANY = 'many.db'
const WAITING = 3000
const SAVED = 5000
const LONGEST_MS = 3000

const quality = { kind: 'best', container: 'mp4' } as const
const videoOf = (number: number) => ({
  id: `v${String(number).padStart(10, '0')}`,
  title: `Video ${number}`,
  durationSeconds: 60,
})

function openMany() {
  const database = openDatabase(MANY, engine.folders().files)
  return { database, queue: new QueueStore(database), history: new HistoryStore(database) }
}

/** A database as after years of use, for the whole app or for the test below. */
export function fillDatabase(): void {
  const { database, queue, history } = openMany()
  if (queue.list().length > 0) return
  queue.addAll(
    Array.from({ length: WAITING }, (_, i) => videoOf(SAVED + i + 1)),
    quality,
  )
  database.transaction(() => {
    for (let i = 1; i <= SAVED; i++) history.add(videoOf(i), quality, `content://none/${i}`)
    // One each hour, so that there are several months.
    database.exec(
      `UPDATE downloads SET finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', '2026-06-01', id || ' hours')`,
    )
  })()
}

test('reads a queue of 3,000 and a history of 5,000 videos within three seconds', async () => {
  fillDatabase()
  // Nothing is known yet, as after a start.
  const { queue, history } = openMany()
  const start = Date.now()
  check(queue.list().length === WAITING, 'The queue is not whole')
  check(history.list().length === SAVED, 'The history is not whole')
  const first = Date.now() - start
  const [{ id } = { id: 0 }] = queue.list()
  const then = Date.now()
  queue.setState(id, 'failed', 'network')
  queue.list()
  const change = Date.now() - then
  queue.setState(id, 'waiting')
  console.log(`Many videos: ${first} ms at the start, ${change} ms after a change`)
  check(first < LONGEST_MS, `It took ${first} ms`)
  check(change < LONGEST_MS / 6, `A change took ${change} ms`)
})
