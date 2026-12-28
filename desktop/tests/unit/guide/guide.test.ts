import { expect, it } from 'vitest'
import type { Did, HintId } from '@shared/facts/guide/hints'
import { FIRST_PRESETS } from '@shared/facts/video/preset'
import type { AppName } from '@shared/facts/app/function-parts'
import { HistoryStore } from '@shared/backend/database/history'
import { KeptListStore } from '@shared/backend/database/kept-lists'
import { SettingsStore } from '@shared/backend/database/settings'
import { Guide } from '@shared/backend/guide/guide'
import { openDatabase } from '../../../src/main/database/open-database'

const best = { kind: 'best' } as const
const NASA = 'https://www.youtube.com/channel/UCLA_DiR1FfKNvjuUpBHmylQ'
const ONE: Did = { did: 'paste', links: 'one' }
const WATCHED: Did = { did: 'watch', knowsWays: false }
const choice = (resolution: number): Did => ({
  did: 'choose',
  wish: { quality: { kind: 'resolution', resolution } },
})

/** Grabmux with some saved videos, on a day that can be changed. */
function start({ app = 'windows', saved = 1, version = '1.7.0' } = {}) {
  const database = openDatabase(':memory:')
  const settings = new SettingsStore(database, 'C:\\Videos')
  const history = new HistoryStore(database)
  const kept = new KeptListStore(database)
  let count = 0
  const save = (channel?: string, channelLink?: string) =>
    history.add(
      { id: `video_${count++}`, title: 'Kites', durationSeconds: 60, channel, channelLink },
      best,
      `C:\\Videos\\${count}.mp4`,
    )
  for (let i = 0; i < saved; i++) save()
  const clock = { now: new Date(2026, 11, 28, 12) }
  const at = (version: string) =>
    new Guide({ settings, history, kept, version }, () => clock.now, app as AppName)
  const guide = at(version)
  const nextDay = () => {
    clock.now = new Date(clock.now.getTime() + 24 * 3600_000)
  }
  const wait = (minutes: number) => {
    clock.now = new Date(clock.now.getTime() + minutes * 60_000)
  }
  const id = (): HintId | undefined => guide.hint()?.id
  return { guide, at, settings, history, kept, save, nextDay, wait, id }
}

it('has no hint at first, and none before the first video was saved', () => {
  expect(start().id()).toBeUndefined()
  const { guide } = start({ saved: 0 })
  guide.note(WATCHED)
  expect(guide.hint()).toBeNull()
})

it('offers to follow a channel after its third video', () => {
  const { guide, save, history, kept, id } = start()
  save('NASA', NASA)
  save('NASA', NASA)
  save('ESA', 'https://www.youtube.com/@ESA')
  expect(guide.hint()).toBeNull()
  save('NASA', NASA)
  expect(guide.hint()).toEqual({ id: 'follow', channel: 'NASA', link: NASA, videos: 3 })
  // Its videos were removed from the history, and with them what is known about the channel.
  history.remove()
  save()
  expect(id()).toBeUndefined()
  for (let i = 0; i < 3; i++) save('NASA', NASA)
  expect(id()).toBe('follow')
  // Whoever follows something knows how, also when it is not followed any more.
  kept.add({ link: NASA, title: 'NASA', quality: best }, [])
  expect(id()).toBeUndefined()
  kept.remove(kept.list()[0]!.id)
  expect(id()).toBeUndefined()
})

it('does not count the same video twice, and none without a channel', () => {
  const { guide, history, save } = start({ saved: 5 })
  save('NASA', NASA)
  const again = { id: 'same', title: 'Kites', durationSeconds: 60, channel: 'NASA' }
  for (const file of ['a', 'b']) history.add({ ...again, channelLink: NASA }, best, file)
  expect(guide.hint()).toBeNull()
})

it('tells about several links after three single ones within ten minutes', () => {
  const { guide, wait, id } = start()
  guide.note(ONE)
  wait(6)
  guide.note(ONE)
  wait(6)
  guide.note(ONE)
  expect(id()).toBeUndefined()
  wait(3)
  guide.note(ONE)
  expect(id()).toBe('several')
  guide.note({ did: 'paste', links: 'several' })
  expect(id()).toBeUndefined()
})

it('tells about Share after the third pasted link, only on the phone', () => {
  for (const app of ['windows', 'phone']) {
    const { guide, wait, id } = start({ app })
    for (let i = 0; i < 3; i++) {
      guide.note(ONE)
      wait(20)
    }
    expect(id()).toBe(app === 'phone' ? 'share' : undefined)
  }
})

it('tells about presets after the same own choices three times in a row', () => {
  const { guide, settings, id } = start()
  guide.note(choice(480))
  guide.note(choice(480))
  guide.note(choice(720))
  guide.note(choice(480))
  guide.note(choice(480))
  guide.note({ did: 'choose', wish: null })
  guide.note(choice(480))
  guide.note(choice(480))
  expect(id()).toBeUndefined()
  // A value that is not set makes no difference.
  guide.note({
    did: 'choose',
    wish: { quality: { kind: 'resolution', resolution: 480, sounds: undefined } },
  })
  expect(guide.hint()).toEqual({
    id: 'preset',
    wish: { quality: { kind: 'resolution', resolution: 480 } },
  })
  settings.set({ presets: [...FIRST_PRESETS, { id: 'own-1', name: 'Mine', quality: best }] })
  expect(id()).toBeUndefined()
})

it('tells about collections after 30 saved videos', () => {
  const { guide, history, save, id } = start({ saved: 29 })
  expect(id()).toBeUndefined()
  save()
  expect(guide.hint()).toEqual({ id: 'collections', videos: 30 })
  history.collections.change({ do: 'add', name: 'Study', videos: [] })
  expect(id()).toBeUndefined()
})

it('tells about the keys after the first watched video, unless the user knows them', () => {
  const { guide, id } = start()
  guide.note(WATCHED)
  expect(id()).toBe('watch')
  guide.note({ did: 'watch', knowsWays: true })
  expect(id()).toBeUndefined()
})

it('shows one hint a day, and each on three days at most', () => {
  const { guide, id, nextDay } = start({ saved: 30 })
  guide.note(WATCHED)
  expect(id()).toBe('collections')
  guide.shown('collections')
  // The same one may stay for the day.
  expect(id()).toBe('collections')
  guide.end(['collections'])
  expect(id()).toBeUndefined()
  nextDay()
  for (let day = 0; day < 3; day++) {
    expect(id()).toBe('watch')
    guide.shown('watch')
    guide.shown('watch')
    nextDay()
  }
  expect(id()).toBeUndefined()
})

it('does not bring a closed hint back after an update', () => {
  const { guide, at } = start({ saved: 30 })
  guide.end(['collections'])
  expect(at('1.8.0').hint()).toBeNull()
})

it('says what is new once for each version that brings something', () => {
  const { guide, at } = start()
  const news = guide.news()
  expect(news).toContain('collections')
  // It came with 1.6.0 already, and the other one is only for the phone.
  expect(news).not.toContain('follow')
  expect(news).not.toContain('statuses')
  // Nobody has seen the line yet.
  expect(guide.news()).toEqual(news)
  guide.newsSeen()
  expect(guide.news()).toEqual([])
  expect(at('1.7.1').news()).toEqual([])
  expect(at('1.7.1').news()).toEqual([])
})

it('names what came since the version before, also on the phone', () => {
  expect(start({ app: 'phone', version: '1.2.0' }).guide.news()).toEqual(
    expect.arrayContaining(['follow', 'statuses', 'collections']),
  )
})

it('says nothing about news after a first installation', () => {
  const { guide, save, at } = start({ saved: 0 })
  expect(guide.news()).toEqual([])
  save()
  expect(guide.news()).toEqual([])
  expect(at('1.7.1').news()).toEqual([])
})

it('begins anew where what it kept makes no sense', () => {
  const { guide, settings, id } = start({ saved: 30 })
  settings.guide = { ...settings.guide, days: 'broken', ended: ['gone'] } as never
  expect(id()).toBe('collections')
  guide.shown('collections')
  expect(settings.guide.days.collections).toEqual(['2026-12-28'])
})
