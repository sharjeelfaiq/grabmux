import type { Database } from 'better-sqlite3'
import { beforeEach, describe, expect, it } from 'vitest'
import { FAVOURITES, MOST_COLLECTIONS, requests } from '@shared/api'
import { HistoryStore } from '@shared/backend/database/history'
import { KeptListStore } from '@shared/backend/database/kept-lists'
import { QueueStore } from '@shared/backend/queue/queue-store'
import { openDatabase } from '../../../src/main/database/open-database'

const best = { kind: 'best' } as const
let database: Database
let history: HistoryStore
beforeEach(() => {
  database = openDatabase(':memory:')
  history = new HistoryStore(database)
})

const save = (title: string) =>
  history.add({ id: title, title, durationSeconds: 1 }, best, `C:\\${title}.mp4`)
const names = () => history.collections.list().map(({ name }) => name)
const make = (name: string, ...videos: number[]) =>
  history.collections.change({ do: 'add', name, videos }).find((one) => one.name === name)!.id
const inIt = (id: number) =>
  history
    .list()
    .filter(({ collections }) => collections.includes(id))
    .map(({ title }) => title)
    .sort()

describe('collections', () => {
  it('hold videos, which can be in several', () => {
    const [kites, boats, hills] = ['Kites', 'Boats', 'Hills'].map(save) as [number, number, number]
    const study = make('Study', kites, boats)
    const calm = make('Calm', boats)
    expect(inIt(study)).toEqual(['Boats', 'Kites'])
    expect(inIt(calm)).toEqual(['Boats'])
    // One number does not exist, and one is there already.
    history.collections.change({ do: 'put', id: study, add: [hills, hills, 999], takeOut: [kites] })
    expect(inIt(study)).toEqual(['Boats', 'Hills'])
    history.collections.change({ do: 'put', id: 999, add: [kites], takeOut: [] })
    expect(history.list().find(({ id }) => id === kites)?.collections).toEqual([])
  })

  it('can be renamed and moved, and no two have the same name', () => {
    const [a, b] = [make('A'), make('B'), make('C')] as [number, number, number]
    const { collections } = history
    collections.change({ do: 'move', id: b, by: -1 })
    expect(names()).toEqual(['B', 'A', 'C'])
    collections.change({ do: 'move', id: b, by: -1 })
    collections.change({ do: 'move', id: a, by: 1 })
    expect(names()).toEqual(['B', 'C', 'A'])
    collections.change({ do: 'rename', id: a, name: 'b' })
    expect(names()).toEqual(['B', 'C', 'A'])
    collections.change({ do: 'rename', id: b, name: 'b' })
    expect(names()).toEqual(['b', 'C', 'A'])
    // The one that is there gets the video.
    collections.change({ do: 'add', name: 'c', videos: [save('Kites')] })
    expect(names()).toEqual(['b', 'C', 'A'])
    expect(inIt(collections.list()[1]!.id)).toEqual(['Kites'])
  })

  it('go away without a video or a file, and their number is never used again', () => {
    const kites = save('Kites')
    const study = make('Study', kites)
    const removed = history.remove(kites)
    history.collections.change({ do: 'remove', id: study })
    const other = make('Other')
    history.restore(removed)
    expect(history.list()).toMatchObject([{ title: 'Kites', collections: [] }])
    expect(other).not.toBe(study)
  })

  it('come back with a video that was taken out of the history', () => {
    const kites = save('Kites')
    const study = make('Study', kites)
    const removed = history.remove()
    expect(inIt(study)).toEqual([])
    history.restore(removed)
    expect(inIt(study)).toEqual(['Kites'])
  })

  it('stay quick with many videos, and have a highest number', () => {
    const videos = database.transaction(() =>
      Array.from({ length: 2000 }, (_, index) => save(`Video ${index}`)),
    )()
    const start = performance.now()
    const id = make('Many', ...videos)
    expect(inIt(id)).toHaveLength(2000)
    expect(performance.now() - start).toBeLessThan(2000)
    for (let index = 0; index < MOST_COLLECTIONS + 5; index++) make2(`More ${index}`)
    expect(names()).toHaveLength(MOST_COLLECTIONS)
  })
  const make2 = (name: string) => history.collections.change({ do: 'add', name, videos: [] })

  it('take no name that is empty or too long', () => {
    const { input } = requests['collections:change']
    const add = (name: string) => input.safeParse({ do: 'add', name, videos: [] })
    expect(add('  ').success).toBe(false)
    expect(add('a'.repeat(61)).success).toBe(false)
    expect(add(' Study ').data).toMatchObject({ name: 'Study' })
  })

  it('still show the videos when a row cannot be read', () => {
    save('Kites')
    database.prepare("UPDATE downloads SET collections = 'x'").run()
    expect(history.list()).toMatchObject([{ title: 'Kites', collections: [] }])
  })
})

describe('favourites', () => {
  const mark = (add: number[], takeOut: number[] = []) =>
    history.collections.change({ do: 'put', id: FAVOURITES.id, add, takeOut })

  it('are there from the beginning, and are no collection of the user', () => {
    const [kites, boats] = ['Kites', 'Boats'].map(save) as [number, number]
    mark([kites, boats])
    mark([], [boats])
    expect(inIt(FAVOURITES.id)).toEqual(['Kites'])
    expect(names()).toEqual([])
    // They come back with a video that was taken out of the history.
    history.restore(history.remove(kites))
    expect(inIt(FAVOURITES.id)).toEqual(['Kites'])
  })

  it('cannot be renamed, moved or removed', () => {
    mark([save('Kites')])
    const { id } = FAVOURITES
    make('Study')
    history.collections.change({ do: 'rename', id, name: 'Other' })
    history.collections.change({ do: 'move', id, by: 1 })
    history.collections.change({ do: 'remove', id })
    expect(names()).toEqual(['Study'])
    expect(inIt(id)).toEqual(['Kites'])
  })

  it('leave a collection of the user with the same name as it is', () => {
    const [kites, boats] = ['Kites', 'Boats'].map(save) as [number, number]
    const own = make(FAVOURITES.name, kites)
    mark([boats])
    expect(own).not.toBe(FAVOURITES.id)
    expect(inIt(own)).toEqual(['Kites'])
    expect(inIt(FAVOURITES.id)).toEqual(['Boats'])
  })
})

it('gets the new videos of a list that the user keeps', () => {
  const kept = new KeptListStore(database)
  const { groups } = new QueueStore(database)
  const study = make('Study')
  kept.add({ link: 'https://www.youtube.com/@kites/videos', title: 'Kites', quality: best }, [])
  const [list] = kept.list()
  expect(list).toMatchObject({ collection: null })
  kept.change({ id: list!.id, quality: best, folder: 'Kites', collection: study })
  expect(kept.list()).toMatchObject([{ collection: study }])

  const groupId = groups.add('Kites', 0, { collection: kept.collection(list!.id) })
  expect(groups.placeOf({ groupId, numberInList: 1 })).toMatchObject({ collection: study })
  history.collections.change({ do: 'remove', id: study })
  expect(kept.list()).toMatchObject([{ collection: null }])
  // A download that began before that finds nothing to go into.
  history.collections.put(study, [save('Kites')])
  expect(history.list()).toMatchObject([{ collections: [] }])
})
