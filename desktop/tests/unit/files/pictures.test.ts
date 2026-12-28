import { beforeEach, expect, it, vi } from 'vitest'
import type { Database } from 'better-sqlite3'
import { HistoryStore } from '@shared/backend/database/history'
import { openDatabase } from '../../../src/main/database/open-database'
import { PictureStore } from '@shared/backend/database/pictures'
import type { Fetch } from '@shared/backend/engines/releases'
import { QueueStore } from '@shared/backend/queue/queue-store'
import { fetchCover, fetchPicture } from '@shared/backend/files/fetch-picture'

const jpeg = Buffer.from([0xff, 0xd8, 0xff])
let database: Database
let history: HistoryStore
beforeEach(() => {
  database = openDatabase(':memory:')
  history = new HistoryStore(database)
})
const saveVideo = (id: string) =>
  history.add({ id, title: id, durationSeconds: null }, { kind: 'audio' }, `C:\\${id}`)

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
  queue.remove([queued])
  pictures.prune()
  expect(await pictures.get('a')).toBeNull()

  // The video was removed while its picture was on the way.
  await pictures.save('a')
  expect(database.prepare('SELECT count(*) FROM pictures').pluck().get()).toBe(0)
})

it('gets the picture of a video of a playlist when it is shown', async () => {
  const fetch = vi.fn(() => Promise.resolve(jpeg))
  const pictures = new PictureStore(database, fetch)
  const queue = new QueueStore(database)
  const videos = [1, 2].map((place) => ({ id: `${place}`, title: 'Kites', place }))
  queue.addAll(videos, { kind: 'audio' }, queue.groups.add('Kites', 0))
  queue.add({ id: 'alone', title: 'alone' }, { kind: 'audio' })
  expect(await pictures.get('2')).toEqual(jpeg)
  expect(await pictures.get('2')).toEqual(jpeg)
  expect(await pictures.get('alone')).toBeNull()
  expect(fetch.mock.calls).toEqual([['2', undefined]])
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

it('accepts only a small picture from the picture server of YouTube', async () => {
  const answer = (body: Buffer, type = 'image/jpeg', status = 200) =>
    vi.fn<Fetch>(() =>
      Promise.resolve(
        new Response(new Uint8Array(body), { status, headers: { 'content-type': type } }),
      ),
    )
  const good = answer(jpeg)
  expect(await fetchPicture('a/../b', undefined, good)).toEqual(new Uint8Array(jpeg))
  expect(good.mock.calls[0]![0]).toBe('https://i.ytimg.com/vi/a%2F..%2Fb/mqdefault.jpg')
  expect(good.mock.calls[0]![1]).toMatchObject({ credentials: 'omit', redirect: 'error' })
  expect(await fetchPicture('a', undefined, answer(jpeg, 'text/html'))).toBeNull()
  expect(await fetchPicture('a', undefined, answer(jpeg, 'image/jpeg', 404))).toBeNull()
  expect(await fetchPicture('a', undefined, answer(Buffer.alloc(800_001)))).toBeNull()
  // Kick and LinkedIn do not say what their pictures are.
  const webp = Buffer.from('RIFF\n\n\n\nWEBPVP8 red kite')
  const unnamed = 'application/octet-stream'
  const photo = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])
  for (const picture of [webp, photo]) {
    expect(await fetchPicture('a', undefined, answer(picture, unnamed))).toEqual(
      new Uint8Array(picture),
    )
  }
  const page = Buffer.from('<html>red kite</html>')
  expect(await fetchPicture('a', undefined, answer(page, unnamed))).toBeNull()
  expect(await fetchPicture('a', undefined, answer(Buffer.alloc(0)))).toBeNull()
})

it('takes the largest picture that YouTube has as cover', async () => {
  const has = (name: string) =>
    vi.fn<Fetch>((url) =>
      Promise.resolve(
        new Response(new Uint8Array(jpeg), {
          status: url.endsWith(`/${name}.jpg`) ? 200 : 404,
          headers: { 'content-type': 'image/jpeg' },
        }),
      ),
    )
  const largest = has('maxresdefault')
  expect(await fetchCover('a', [], largest)).toEqual({
    bytes: new Uint8Array(jpeg),
    type: 'jpeg',
  })
  expect(largest).toHaveBeenCalledTimes(1)
  const small = has('mqdefault')
  expect(await fetchCover('a', [], small)).not.toBeNull()
  expect(small).toHaveBeenCalledTimes(3)
  expect(await fetchCover('a', [], has('nothing'))).toBeNull()
  // Another site has no usual place, and an address at home is never asked.
  expect(await fetchCover('tiktok:1', [], largest)).toBeNull()
  expect(
    await fetchCover('tiktok:1', ['https://192.168.1.1/maxresdefault.jpg'], largest),
  ).toBeNull()
  expect(largest).toHaveBeenCalledTimes(1)
  // The next smaller one is used when the largest is missing.
  const sizes = ['large', 'middle', 'little'].map((name) => `https://p16.example.com/${name}.jpg`)
  const middle = has('middle')
  expect(await fetchCover('tiktok:1', sizes, middle)).not.toBeNull()
  expect(middle.mock.calls.map(([url]) => url)).toEqual(sizes.slice(0, 2))
})

it('fetches the picture of another site from the address that the site gave', async () => {
  const jpeg = Buffer.from('picture')
  const fetch = vi.fn<Fetch>(() =>
    Promise.resolve(
      new Response(new Uint8Array(jpeg), { headers: { 'content-type': 'image/webp' } }),
    ),
  )
  const from = (address?: string) => fetchPicture('tiktok:7300000000000000001', address, fetch)
  expect(await from('https://p16-sign.example-cdn.com/cover.webp?x=1')).toEqual(
    new Uint8Array(jpeg),
  )
  expect(fetch).toHaveBeenCalledTimes(1)
  for (const address of [
    undefined,
    'http://p16-sign.example-cdn.com/cover.webp',
    'https://192.168.1.1/cover.webp',
    'https://localhost/cover.webp',
    'https://router.home/cover.webp',
    'https://user@example.com/cover.webp',
    'https://example.com:8443/cover.webp',
    'https://[::1]/cover.webp',
    'file:///C:/secret.jpg',
    'not an address',
  ]) {
    expect(await from(address)).toBeNull()
  }
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('keeps the picture of a video on the page only while the app runs', async () => {
  const database = openDatabase(':memory:')
  const fetch = vi.fn(() => Promise.resolve(new Uint8Array([1, 2, 3])))
  const pictures = new PictureStore(database, fetch)
  expect(await pictures.get('tiktok:1')).toBeNull()
  pictures.know({ id: 'tiktok:1', thumbnailUrl: 'https://example.com/a.jpg' })
  expect(await pictures.get('tiktok:1')).toHaveLength(3)
  expect(await pictures.get('tiktok:1')).toHaveLength(3)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch).toHaveBeenCalledWith('tiktok:1', 'https://example.com/a.jpg')
  expect(await new PictureStore(database, fetch).get('tiktok:1')).toBeNull()
})
