import { beforeEach, expect, it, vi } from 'vitest'
import type { Database } from 'better-sqlite3'
import { HistoryStore } from '@shared/backend/database/history'
import { openDatabase } from '../../src/main/database/open-database'
import { PictureStore } from '@shared/backend/database/pictures'
import type { Fetch } from '@shared/backend/engines/releases'
import { QueueStore } from '@shared/backend/queue/queue-store'
import { fetchPicture } from '@shared/backend/video/fetch-picture'

const jpeg = Buffer.from([0xff, 0xd8, 0xff])
let database: Database
let history: HistoryStore
beforeEach(() => {
  database = openDatabase(':memory:')
  history = new HistoryStore(database)
})
const saveVideo = (id: string) => history.add({ id, title: id }, { kind: 'audio' }, `C:\\${id}`)

it('keeps the picture of a listed video and gets it only once', async () => {
  const fetch = vi.fn(() => Promise.resolve(jpeg))
  const pictures = new PictureStore(database, fetch)
  saveVideo('a')
  void pictures.save('a')
  // The page may ask before the picture has arrived.
  expect(await pictures.get('a')).toEqual(jpeg)
  await pictures.save('a')
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(await pictures.get('b')).toBeNull()
})

it('deletes a picture with the last entry of its video', async () => {
  const pictures = new PictureStore(database, () => Promise.resolve(jpeg))
  const queue = new QueueStore(database)
  const queued = queue.add({ id: 'a', title: 'a' }, { kind: 'audio' })
  saveVideo('a')
  await pictures.save('a')
  history.remove()
  pictures.prune()
  expect(await pictures.get('a')).toEqual(jpeg)
  queue.remove(queued)
  pictures.prune()
  expect(await pictures.get('a')).toBeNull()

  // The video was removed while its picture was on the way.
  await pictures.save('a')
  expect(await pictures.get('a')).toBeNull()
})

it('goes on without a picture, and tries again next time', async () => {
  const fetch = vi.fn<() => Promise<Buffer>>().mockRejectedValueOnce(new Error('offline'))
  fetch.mockResolvedValue(jpeg)
  const pictures = new PictureStore(database, fetch)
  saveVideo('a')
  await pictures.save('a')
  expect(await pictures.get('a')).toBeNull()
  await pictures.save('a')
  expect(await pictures.get('a')).toEqual(jpeg)
})

it('accepts only a small JPEG from the picture server', async () => {
  const answer = (body: Buffer, type = 'image/jpeg', status = 200) =>
    vi.fn<Fetch>(() =>
      Promise.resolve(
        new Response(new Uint8Array(body), { status, headers: { 'content-type': type } }),
      ),
    )
  const good = answer(jpeg)
  expect(await fetchPicture('a/../b', good)).toEqual(new Uint8Array(jpeg))
  expect(good.mock.calls[0]![0]).toBe('https://i.ytimg.com/vi/a%2F..%2Fb/mqdefault.jpg')
  expect(good.mock.calls[0]![1]).toMatchObject({ credentials: 'omit', redirect: 'error' })
  expect(await fetchPicture('a', answer(jpeg, 'text/html'))).toBeNull()
  expect(await fetchPicture('a', answer(jpeg, 'image/jpeg', 404))).toBeNull()
  expect(await fetchPicture('a', answer(Buffer.alloc(200_001)))).toBeNull()
  expect(await fetchPicture('a', answer(Buffer.alloc(0)))).toBeNull()
})
