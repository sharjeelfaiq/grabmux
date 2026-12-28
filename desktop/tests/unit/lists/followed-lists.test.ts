import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ListEntry, RequestInput } from '@shared/api'
import type { Failure } from '@shared/facts/problems/failures'
import { HistoryStore } from '@shared/backend/database/history'
import { KeptListStore } from '@shared/backend/database/kept-lists'
import { SettingsStore } from '@shared/backend/database/settings'
import type { Notice } from '@shared/backend/app/notices'
import { FollowedLists } from '@shared/backend/lists/followed-lists'
import type { KeptLists } from '@shared/backend/lists/kept-lists'
import { openDatabase } from '../../../src/main/database/open-database'

// How new videos are found is tested in kept-lists.test.ts. Here, the site answers at once.
const quality = { kind: 'best' } as const
const DAILY = { every: 'day', at: '18:00' } as const
const HOUR = 3_600_000
/** A Wednesday, at noon on the clock of this PC. */
const NOON = new Date(2026, 11, 30, 12).getTime()
const time = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime()

let now: number
let database: ReturnType<typeof openDatabase>
let kept: KeptListStore
let settings: SettingsStore
let followed: FollowedLists
let told: Notice[]
let added: { name: string; start: boolean; ids: string[] }[]
let items: { id: number; state: string }[]
let schedule: { phase: string } | null
let isFree: boolean
let mayStart: boolean
let asked: number[]
/** What each list has now, or why it cannot be read. */
let site: Record<number, string[] | Failure['kind'] | 'gone' | 'stopped'>

const entry = (id: string): ListEntry => ({
  ...{ id, title: `Video ${id}`, durationSeconds: 60, publishedOn: null },
  ...{ thumbnailUrl: null, problem: null, list: null, channel: null },
})
const lists = {
  list: () => kept.list(),
  change: ({ id }: { id: number }) =>
    kept.change({ id, quality, folder: 'Kites', collection: null }),
  look: ({ id }: { id: number }) => {
    asked.push(id)
    const answer = site[id] ?? []
    const failed = typeof answer === 'string' && answer !== 'gone' && answer !== 'stopped'
    if (answer === 'gone') kept.setGone(id)
    else if (typeof answer !== 'string') {
      const { taken, saved } = kept.findings(id)!
      const found = answer.filter((one) => !taken.includes(one) && !saved.has(one)).map(entry)
      kept.setFindings(id, 'Kites', { known: [], taken, found })
    }
    const failure = failed ? { kind: answer, log: null, site: 'youtube' as const } : null
    return Promise.resolve({ lists: kept.list(), failure })
  },
} as unknown as KeptLists

/** What the renewal of the engine finds when it is called. */
let askedBefore: number[]
const renewal = {
  look: () => {
    askedBefore.push(asked.length)
    return Promise.resolve()
  },
} as unknown as ConstructorParameters<typeof FollowedLists>[0]['renewal']

function start() {
  const queue = {
    state: () => ({ items }),
    schedule: {
      get state() {
        return schedule
      },
    },
    additions: {
      addNew: ({ name, start, videos, keptId = 0 }: RequestInput<'queue:add-list'>) => {
        const ids = videos.map(({ id }) => id)
        kept.skip(keptId, ids)
        added.push({ name, start, ids })
        const numbers = ids.map((_, index) => items.length + index + 1)
        items.push(...numbers.map((id) => ({ id, state: 'waiting' })))
        return numbers
      },
    },
  } as unknown as ReturnType<ConstructorParameters<typeof FollowedLists>[2]>
  followed = new FollowedLists(
    { kept, settings, mayStartQueue: () => mayStart, renewal },
    lists,
    () => queue,
    { mayDownload: () => isFree },
    (notice) => void (notice && told.push(notice)),
    () => undefined,
    () => now,
  )
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOON, toFake: ['Date', 'setInterval', 'clearInterval'] })
  database = openDatabase(':memory:')
  kept = new KeptListStore(database)
  settings = new SettingsStore(database, 'C:\\Videos')
  ;[told, added, items, asked, site, schedule] = [[], [], [], [], {}, null]
  askedBefore = []
  ;[now, isFree, mayStart] = [NOON, true, true]
  start()
})
afterEach(() => {
  followed.close()
  database.close()
  vi.useRealTimers()
})

/** Goes to this time, and lets Grabmux look at the clock. */
async function goTo(at: number) {
  now = at
  vi.setSystemTime(at)
  followed.look()
  await done()
}
const done = () => vi.waitFor(() => expect(followed.isLooking).toBe(false))
function keep(name = 'kites', ...videos: string[]): number {
  const link = `https://www.youtube.com/@${name}/videos`
  kept.add({ link, title: 'Kites', quality }, [])
  const { id } = kept.list().find((list) => list.link === link)!
  site[id] = videos
  return id
}
const wanted = (id: number, follow: { every: 'day' | 'week'; at: string } | null = DAILY) =>
  followed.change({ id, quality, folder: 'Kites', follow, collection: null })
async function follow(...videos: string[]): Promise<number> {
  const id = keep('kites', ...videos)
  wanted(id)
  await done()
  return id
}
const of = (id: number) => kept.list().find((list) => list.id === id)!.follow
const many = Array.from({ length: 11 }, (_, index) => `n${index}`)

it('lets the engine be renewed before it asks a site', async () => {
  await follow('old1')
  await goTo(time(30, 18))
  expect(askedBefore).toEqual([0, 1])
  expect(asked).toHaveLength(2)
})

it('saves only what comes after it was switched on, once a day', async () => {
  const id = keep('kites', 'old1', 'old2')
  await goTo(time(30, 19))
  expect(asked).toEqual([])
  await goTo(NOON)
  wanted(id)
  await done()
  expect(asked).toEqual([id])
  expect(added).toEqual([])
  expect(of(id)).toMatchObject({ hasBegun: true, waits: null, nextAt: time(30, 18) })

  site[id] = ['new1', 'old1', 'old2']
  await goTo(time(30, 17))
  expect(asked).toHaveLength(1)
  await goTo(time(30, 18))
  expect(added).toEqual([{ name: 'Kites', start: true, ids: ['new1'] }])
  expect(of(id)?.nextAt).toBe(time(31, 18))
  // Nothing new, and the old ones still belong to the user.
  await goTo(time(31, 18))
  expect(added).toHaveLength(1)
  expect(kept.list()[0]?.found).toBe(2)
  expect(told).toEqual([])
})

it('looks once a week, on the same day', async () => {
  const id = keep()
  wanted(id, { every: 'week', at: '09:00' })
  await done()
  const first = new Date(of(id)!.nextAt)
  expect([first.getDate(), first.getHours()]).toEqual([6, 9])
  await goTo(first.getTime())
  expect(of(id)?.nextAt).toBe(new Date(2027, 0, 13, 9).getTime())
  // Another time counts at once, without asking the site.
  wanted(id)
  expect(asked).toHaveLength(2)
  expect(of(id)?.nextAt).toBe(time(37, 18))
})

it('asks the user about very many videos, and waits until then', async () => {
  const id = await follow('old')
  site[id] = [...many, 'old']
  await goTo(time(30, 18))
  expect(added).toEqual([])
  expect(of(id)?.waits).toBe('too-many')
  expect(told.map(({ title }) => title)).toEqual(['Kites has 11 new videos'])
  await goTo(time(32, 18))
  expect(asked).toHaveLength(2)
  expect(followed.nextLook).toBeUndefined()

  // The user has chosen some, and the others are not wanted.
  kept.skip(id, many)
  site[id] = ['new', ...many, 'old']
  await goTo(time(32, 19))
  expect(added.map(({ ids }) => ids)).toEqual([['new']])
  expect(of(id)?.waits).toBeNull()
  expect(told).toHaveLength(1)
})

it('never tries a site again by itself after a bot check', async () => {
  const [one, two] = [await follow('old'), keep('boats', 'old')]
  wanted(two)
  await done()
  site[one] = 'bot-check'
  asked = []
  await goTo(time(30, 18))
  // The second list is on the same site, so it is left alone too.
  expect(asked).toEqual([one])
  expect([of(one)?.waits, of(two)?.waits]).toEqual(['bot-check', 'bot-check'])
  expect(told.map(({ title }) => title)).toEqual(['Grabmux stopped looking on YouTube'])
  site[one] = ['new', 'old']
  followed.close()
  start()
  await goTo(time(40, 18))
  expect(asked).toEqual([one])
  expect(followed.nextLook).toBeUndefined()

  // The user does it, and it works again.
  expect((await followed.lookNow({ id: one })).failure).toBeNull()
  expect(added.map(({ ids }) => ids)).toEqual([['new']])
  expect(of(two)).toMatchObject({ waits: null, nextAt: time(41, 18) })
})

it('does not ask after a bot check that stopped a download', async () => {
  const id = await follow('old')
  settings.botChecks = { youtube: { at: time(30, 17) } }
  await goTo(time(30, 18))
  expect(asked).toEqual([id])
  expect(of(id)?.waits).toBe('bot-check')
})

it('looks later without a connection, and at the next time when a list cannot be read', async () => {
  const id = await follow('old')
  isFree = false
  await goTo(time(30, 18))
  expect(asked).toHaveLength(1)
  expect(of(id)).toMatchObject({ waits: 'connection', nextAt: time(30, 19) })
  isFree = true
  site[id] = 'network'
  await goTo(time(30, 19))
  expect(of(id)).toMatchObject({ waits: 'connection', nextAt: time(30, 20) })
  site[id] = 'extraction'
  await goTo(time(30, 20))
  expect(of(id)).toMatchObject({ waits: 'not-read', nextAt: time(31, 18) })
  site[id] = 'gone'
  await goTo(time(31, 18))
  expect(of(id)).toMatchObject({ waits: null, nextAt: time(32, 18) })
  expect(told).toEqual([])
})

it('makes up for a look that was missed while Grabmux was closed, once', async () => {
  const id = await follow('old')
  followed.close()
  site[id] = ['new', 'old']
  now = time(35, 7)
  start()
  // On Android it has to be in front, or called by the system.
  mayStart = false
  await goTo(now)
  expect(asked).toHaveLength(1)
  followed.look(true)
  expect(followed.isLooking).toBe(true)
  await done()
  expect(added.map(({ ids }) => ids)).toEqual([['new']])
  expect(of(id)?.nextAt).toBe(time(35, 18))
})

it('can be paused, stopped in the middle and switched off without losing a video', async () => {
  const id = await follow('old')
  followed.pause({ id, isPaused: true })
  site[id] = ['new', 'old']
  await goTo(time(30, 18))
  expect(asked).toHaveLength(1)
  followed.pause({ id, isPaused: false })
  await done()
  expect(added.map(({ ids }) => ids)).toEqual([['new']])

  // The user looks into another list, which ends this look.
  site[id] = 'stopped'
  await goTo(time(31, 18))
  expect(of(id)?.nextAt).toBe(time(31, 18))
  site[id] = ['newer', 'new', 'old']
  await goTo(time(31, 18) + HOUR)
  expect(added).toHaveLength(2)

  wanted(id, null)
  expect(of(id)).toBeNull()
  await goTo(time(33, 18))
  expect(added).toHaveLength(2)
})

it('leaves the start to the time that the user chose for the queue', async () => {
  const id = await follow()
  schedule = { phase: 'waiting' }
  site[id] = ['new']
  await goTo(time(30, 18))
  expect(added).toEqual([{ name: 'Kites', start: false, ids: ['new'] }])
})

it('says once how many new videos were saved', async () => {
  const id = await follow()
  new HistoryStore(database).add({ id: 'b', title: 'b', durationSeconds: 1 }, quality, 'b.mp4')
  site[id] = ['a', 'b', 'c', 'd']
  await goTo(time(30, 18))
  expect(added[0]?.ids).toEqual(['a', 'c', 'd'])
  const run = { saved: 2, failed: 0, stop: null }
  items[0]!.state = items[1]!.state = 'done'
  expect(followed.notice(run)).toMatchObject({
    title: '2 new videos were saved',
    body: 'From Kites',
  })
  // The third one came later, with others that the user wanted.
  items[2]!.state = 'done'
  expect(followed.notice({ saved: 4, failed: 1, stop: null })).toMatchObject({
    title: '1 new video was saved',
    body: 'From Kites. 4 videos saved in all. 1 not saved',
  })
  expect(followed.notice(run)).toBeUndefined()
})

it('waits until the next day when 30 videos were saved', async () => {
  const id = await follow('old')
  let last: string[] = ['old']
  for (const round of [1, 2, 3]) {
    last = [...Array.from({ length: 10 }, (_, place) => `r${round}-${place}`), ...last]
    site[id] = last
    vi.setSystemTime((now += 1000))
    await followed.lookNow({ id })
  }
  expect(added).toHaveLength(3)
  site[id] = ['one-more', ...last]
  await goTo(time(30, 18))
  expect(added).toHaveLength(3)
  expect(of(id)).toMatchObject({ waits: 'day-limit', nextAt: time(31, 18) })
  await goTo(time(31, 18))
  expect(added.at(-1)?.ids).toEqual(['one-more'])
  expect(of(id)?.waits).toBeNull()
})

it('says so when a day has no room for the size of the new videos', async () => {
  const id = await follow('old')
  site[id] = ['a', 'b', 'c', 'old']
  await goTo(time(30, 18))
  items[0]!.state = 'done'
  kept.setFollow(id, { ...kept.follow(id)!, waits: 'day-limit' })
  const run = { saved: 1, failed: 0, stop: null }
  expect(followed.notice(run)?.title).toBe('1 new video was saved, 2 left')
  // From now on they belong to the user.
  expect(followed.notice(run)).toBeUndefined()
})
