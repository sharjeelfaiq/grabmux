import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, expect, it, vi } from 'vitest'
import { HistoryStore } from '@shared/backend/database/history'
import { TextStore } from '@shared/backend/database/texts'
import { SettingsStore } from '@shared/backend/database/settings'
import { Backups } from '@shared/backend/settings/backups'
import { FAVOURITES, requests } from '@shared/api'
import { FIRST_PRESETS, withOthers } from '@shared/facts/video/preset'
import { openDatabase, textsIn } from '../../../src/main/database/open-database'

const root = mkdtempSync(join(tmpdir(), 'grabmux-backup-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

const best = { kind: 'best' } as const
const NAME = 'Kites [kites_00001].mp4'

/** A PC with its own save folder. Both use the same file. */
let file: string | null = null
function device(name: string) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder, { recursive: true })
  const database = openDatabase(':memory:')
  const settings = new SettingsStore(database, saveFolder)
  const history = new HistoryStore(database)
  const texts = new TextStore(textsIn(':memory:'))
  const backups = new Backups({
    settings,
    history,
    texts,
    saveText: async (_name, text) => ((file = text), true),
    pickText: async () => (file === null ? null : { name: 'copy.json', text: file }),
  })
  const put = (place: string) => writeFileSync(join(saveFolder, place), 'video')
  return { saveFolder, settings, history, texts, backups, put }
}
const video = (id: string, title: string) => ({ id, title, durationSeconds: 60 })

/** Changes what is in the file, with the right checksum. */
function forge(change: (content: Record<string, unknown>) => void, more: object = {}): void {
  const whole = JSON.parse(file!) as { content: Record<string, unknown> }
  change(whole.content)
  const sha256 = createHash('sha256').update(JSON.stringify(whole.content)).digest('hex')
  file = JSON.stringify({ ...whole, sha256, ...more })
}

it('brings the history and the settings to another device, and deletes nothing there', async () => {
  const old = device('old')
  mkdirSync(join(old.saveFolder, 'Boats'))
  old.history.add(video('kites_00001', 'Kites'), best, join(old.saveFolder, NAME))
  const chapters = ['One', 'Two'].map((title) => ({
    title,
    file: join(old.saveFolder, 'Boats', `${title}.mp4`),
  }))
  old.history.add(video('boats_00001', 'Boats'), best, chapters[0]!.file, chapters)
  old.history.add(video('gone_000001', 'Gone'), best, 'E:\\Elsewhere\\Gone.mkv')
  old.history.add(video('removed_001', 'Removed'), best, join(old.saveFolder, 'Removed.mp4'))
  old.history.remove(old.history.list().find(({ title }) => title === 'Removed')!.id)
  old.settings.set({ theme: 'dark', noticeRead: true, idInName: false, sounds: false })
  expect(await old.backups.save({ withTexts: false })).toEqual({ status: 'ok', videos: 3 })
  expect(file).not.toContain(JSON.stringify(old.saveFolder).slice(1, -1))
  expect(file).not.toContain('Elsewhere')

  const fresh = device('fresh')
  fresh.history.add(video('mine_000001', 'Mine'), best, join(fresh.saveFolder, 'Mine.mp4'))
  fresh.put(NAME)
  mkdirSync(join(fresh.saveFolder, 'Boats'))
  fresh.put('Boats/Two.mp4')
  const before = fresh.settings.get()
  const reply = await fresh.backups.open()
  expect(reply).toMatchObject({ status: 'ok', system: 'Windows', videos: 3, known: 0 })
  expect(requests['backup:open'].output.parse(reply)).toEqual(reply)
  if (reply.status !== 'ok') throw new Error()
  expect(reply.settings).toMatchObject({ theme: 'dark', idInName: false, sounds: false })
  for (const own of [
    'saveFolder',
    'noticeRead',
    'storyNoticeRead',
    'sponsorNoticeRead',
    'aiApps',
    'aiSavedVideos',
    'hiddenNoticeRead',
    'whenClosed',
    'windowZoom',
  ]) {
    expect(reply.settings).not.toHaveProperty(own)
  }
  // The window hands them to the same request as every other setting.
  expect(requests['settings:set'].input.parse(reply.settings)).toEqual(reply.settings)
  expect(fresh.history.list()).toHaveLength(1)
  expect(fresh.settings.get()).toEqual(before)

  expect(await fresh.backups.addVideos()).toEqual({ added: 3, missing: 1, texts: 0 })
  const files = Object.fromEntries(fresh.history.list().map((one) => [one.title, one]))
  expect(files['Mine']).toMatchObject({ isCopied: false })
  expect(files['Kites']).toMatchObject({ file: join(fresh.saveFolder, NAME), isCopied: true })
  expect(files['Kites']?.finishedAt).toBe(
    old.history.list().find(({ title }) => title === 'Kites')?.finishedAt,
  )
  expect(files['Boats']?.files?.map((one) => one.file)).toEqual(
    ['One', 'Two'].map((title) => join(fresh.saveFolder, 'Boats', `${title}.mp4`)),
  )
  // It is there as soon as the user copies it.
  expect(files['Gone']?.file).toBe(join(fresh.saveFolder, 'Gone.mkv'))
  expect(fresh.history.remembered()).toMatchObject([{ videoId: 'removed_001' }])

  // Once more adds nothing.
  expect(await fresh.backups.open()).toMatchObject({ videos: 3, known: 3 })
  expect(await fresh.backups.addVideos()).toEqual({ added: 0, missing: 0, texts: 0 })
  expect(await fresh.backups.addVideos()).toEqual({ added: 0, missing: 0, texts: 0 })
  expect(fresh.history.list()).toHaveLength(4)
})

it('finds a file that the phone had in another folder', async () => {
  const phone = device('phone')
  phone.history.add(video('kites_00001', 'Kites'), best, join(phone.saveFolder, 'YouTube', NAME))
  await phone.backups.save({ withTexts: false })
  forge((content) => (content['system'] = 'Android'))
  const pc = device('pc')
  pc.put(NAME)
  expect(await pc.backups.open()).toMatchObject({ status: 'ok', system: 'Android' })
  expect(await pc.backups.addVideos()).toEqual({ added: 1, missing: 0, texts: 0 })
  expect(pc.history.list()[0]?.file).toBe(join(pc.saveFolder, NAME))
})

it('refuses a damaged, a changed and a newer file, and a file of something else', async () => {
  const pc = device('refusing')
  pc.history.add(video('kites_00001', 'Kites'), best, join(pc.saveFolder, NAME))
  await pc.backups.save({ withTexts: false })
  const good = file!
  for (const bad of [
    good.slice(0, -20),
    good.replace('Kites', 'Boats'),
    '',
    '[]',
    '{"app":"Grabmux","format":1,"sha256":"","content":{}}',
    good.replace('"Grabmux"', '"Other"'),
  ]) {
    file = bad
    expect(await pc.backups.open()).toMatchObject({
      status: 'refused',
      message: expect.stringContaining('damaged. Nothing was changed.') as string,
    })
    expect(await pc.backups.addVideos()).toEqual({ added: 0, missing: 0, texts: 0 })
  }
  file = good
  forge(() => undefined, { format: 2 })
  expect(await pc.backups.open()).toMatchObject({
    message: expect.stringContaining('newer version') as string,
  })
  file = null
  expect(await pc.backups.open()).toEqual({ status: 'closed' })
  expect(pc.history.list()).toHaveLength(1)
})

it('never lets a harmful file lead out of the save folder or to a program', async () => {
  const pc = device('harmed')
  writeFileSync(join(root, 'secret.mp4'), 'video')
  pc.put('tool.exe')
  pc.history.add(video('kites_00001', 'Kites'), best, join(pc.saveFolder, NAME))
  await pc.backups.save({ withTexts: false })
  const places = [
    '../secret.mp4',
    '..\\secret.mp4',
    join(root, 'secret.mp4'),
    '//server/share/secret.mp4',
    '\\\\server\\share\\secret.mp4',
    'tool.exe',
    'tool.exe:hidden.mp4',
    'a/../../secret.mp4',
    '',
  ]
  forge((content) => {
    const [entry] = content['history'] as object[]
    content['history'] = [
      ...places.map((place, index) => ({ ...entry, place, finishedAt: index })),
      { ...entry, finishedAt: 8e15, title: 'From the future' },
      { ...entry, finishedAt: 1e300 },
      { ...entry, videoId: "'; DROP TABLE downloads; --" },
      { ...entry, quality: { kind: 'run' } },
      null,
    ]
    content['settings'] = {
      ...{ saveFolder: 'C:\\Windows', noticeRead: true, theme: 'dark', speedLimit: 'fast' },
      ...{ __proto__: { idInName: false }, unknown: 1 },
    }
  })
  const reply = await pc.backups.open()
  expect(reply).toMatchObject({ status: 'ok', settings: { theme: 'dark' } })
  expect(Object.keys(reply.status === 'ok' ? reply.settings : {})).toEqual(['theme'])
  expect(await pc.backups.addVideos()).toEqual({
    added: places.length + 1,
    missing: places.length + 1,
    texts: 0,
  })
  const added = pc.history.list().filter(({ isCopied }) => isCopied)
  const future = added.find(({ title }) => title === 'From the future')
  expect(future?.finishedAt).toBeLessThanOrEqual(Date.now())
  expect(new Set(added.filter((one) => one !== future).map((one) => one.file))).toEqual(
    new Set(['']),
  )
})

it('says when the copy could not be written, and when the user closed the picker', async () => {
  const { settings, history, texts } = device('closing')
  const saveText = vi.fn().mockResolvedValueOnce(false).mockRejectedValueOnce(new Error('EACCES'))
  const backups = new Backups({
    ...{ settings, history, texts, saveText },
    pickText: () => Promise.reject(new Error('EIO')),
  })
  expect(await backups.save({ withTexts: false })).toEqual({ status: 'closed' })
  expect(await backups.save({ withTexts: false })).toMatchObject({ status: 'failed' })
  expect(await backups.open()).toMatchObject({ status: 'refused' })
})

it('takes the texts along when the user wants that, and says how many', async () => {
  const old = device('said')
  const place = join(old.saveFolder, NAME)
  old.history.add(video('kites_00001', 'Kites'), best, place, undefined, new Date(1e12), [null])
  old.history.add(video('boats_00001', 'Boats'), best, join(old.saveFolder, 'Boats.mp4'))
  const track = { id: 'ur', name: 'Urdu', isAutomatic: true }
  const text = (words: string) => ({
    ...{ title: 'Kites', tracks: [track], track },
    paragraphs: [{ seconds: 1.5, text: words, lines: [{ at: 0, seconds: 1.5 }] }],
  })
  const urdu = text('پتنگیں واپس آ گئیں')
  old.texts.put('kites_00001', urdu)
  old.texts.put('boats_00001')
  await old.backups.save({ withTexts: false })
  expect(file).not.toContain('پتنگیں')
  await old.backups.save({ withTexts: true })
  expect(file).toContain('پتنگیں')
  expect(new TextEncoder().encode(file!).length).toBeGreaterThan(old.texts.forCopy().bytes)

  const fresh = device('said-too')
  expect(await fresh.backups.open()).toMatchObject({ videos: 2, known: 0, texts: 1 })
  expect(await fresh.backups.addVideos()).toEqual({ added: 2, missing: 2, texts: 1 })
  expect(fresh.texts.get('kites_00001')).toEqual(urdu)
  const cuts = fresh.history.list().map(({ title, cuts }) => [title, cuts])
  expect(Object.fromEntries(cuts)).toEqual({ Kites: [null], Boats: undefined })
  expect(await fresh.backups.open()).toMatchObject({ known: 2, texts: 0 })

  // What makes no sense, and the text of a video that is in no list, are left out.
  forge((content) => {
    const [good] = content['texts'] as object[]
    content['texts'] = [
      ...[{ ...good, videoId: '../x' }, { ...good, paragraphs: 'none' }, null],
      ...[
        { ...good, videoId: 'nobody_0001' },
        { ...good, videoId: 'boats_00001' },
      ],
    ]
  })
  const third = device('said-badly')
  third.texts.put('boats_00001', text('my own'))
  expect(await third.backups.open()).toMatchObject({ videos: 2, texts: 0 })
  expect(await third.backups.addVideos()).toMatchObject({ added: 2, texts: 0 })
  expect(third.texts.get('boats_00001')?.paragraphs[0]?.text).toBe('my own')
  expect(third.texts.known().size).toBe(1)
})

it('takes the words below the videos along, and never replaces those that are here', async () => {
  const old = device('below')
  old.history.add(video('kites_00001', 'Kites'), best, join(old.saveFolder, NAME))
  old.history.add(video('boats_00001', 'Boats'), best, join(old.saveFolder, 'Boats.mp4'))
  old.texts.putDescription('kites_00001', 'دو کپ آٹا\nhttps://example.org')
  old.texts.putDescription('boats_00001', '')
  await old.backups.save({ withTexts: false })
  expect(file).not.toContain('example.org')
  await old.backups.save({ withTexts: true })

  const fresh = device('below-too')
  expect(await fresh.backups.open()).toMatchObject({ videos: 2, texts: 1 })
  expect(await fresh.backups.addVideos()).toMatchObject({ added: 2, texts: 1 })
  expect(fresh.texts.description('kites_00001')).toBe('دو کپ آٹا\nhttps://example.org')
  // Nobody knows yet that the other one has none.
  expect(fresh.texts.description('boats_00001')).toBeUndefined()
  expect(await fresh.backups.open()).toMatchObject({ known: 2, texts: 0 })

  forge((content) => {
    content['descriptions'] = [
      ...[
        { videoId: '../x', text: 'a' },
        { videoId: 'boats_00001', text: 'x'.repeat(10_001) },
      ],
      ...[null, { videoId: 'nobody_0001', text: 'a' }, { videoId: 'kites_00001', text: 'Other' }],
    ]
  })
  const third = device('below-badly')
  third.texts.putDescription('kites_00001', 'My own')
  expect(await third.backups.open()).toMatchObject({ videos: 2, texts: 0 })
  expect(await third.backups.addVideos()).toMatchObject({ added: 2, texts: 0 })
  expect(third.texts.description('kites_00001')).toBe('My own')
  expect(third.texts.described().size).toBe(1)

  // One of a version that did not know them yet.
  forge((content) => delete content['descriptions'])
  expect(await device('below-before').backups.open()).toMatchObject({ videos: 2, texts: 0 })
})

it('puts the presets of two devices together', () => {
  const mine = { presets: [...FIRST_PRESETS], defaultPreset: null }
  const others = [
    { id: 'music', name: 'MUSIC', quality: { kind: 'audio', format: 'm4a' } },
    { id: 'small', name: 'For the train', quality: { kind: 'resolution', resolution: 360 } },
  ] as const
  const { presets, defaultPreset } = withOthers(mine, {
    ...{ presets: [...others], defaultPreset: 'small' },
  })
  expect(presets.map(({ name }) => name)).toEqual([
    'Best video',
    'MUSIC',
    'Small file',
    'For the train',
  ])
  expect(new Set(presets.map(({ id }) => id)).size).toBe(4)
  expect(presets.find(({ id }) => id === defaultPreset)?.name).toBe('For the train')
  expect(withOthers(mine, { defaultPreset: 'nobody' })).toEqual({ presets: [...FIRST_PRESETS] })
  const many = Array.from({ length: 20 }, (_, index) => ({
    ...others[0],
    ...{ id: `many-${index}`, name: `Preset ${index}` },
  }))
  expect(withOthers(mine, { presets: many }).presets).toHaveLength(20)
})

it('brings the collections along, also for videos that are there already', async () => {
  const old = device('sorted')
  const kites = old.history.add(video('kites_00001', 'Kites'), best, join(old.saveFolder, NAME))
  await old.backups.save({ withTexts: false })
  const fresh = device('sorted-too')
  await fresh.backups.open()
  await fresh.backups.addVideos()
  const own = fresh.history.add(video('mine_000001', 'Mine'), best, 'C:\\Mine.mp4')
  fresh.history.collections.change({ do: 'add', name: 'study', videos: [own] })

  const boats = old.history.add(video('boats_00001', 'Boats'), best, 'C:\\Boats.mp4')
  old.history.collections.change({ do: 'add', name: 'Recipes', videos: [] })
  old.history.collections.change({ do: 'add', name: 'Study', videos: [kites, boats] })
  await old.backups.save({ withTexts: false })
  expect(await fresh.backups.open()).toMatchObject({ videos: 2, known: 1, collections: 2 })
  expect(await fresh.backups.addVideos()).toMatchObject({ added: 1 })
  const all = fresh.history.collections.list()
  expect(all.map(({ name }) => name)).toEqual(['study', 'Recipes'])
  const study = fresh.history.list().filter(({ collections }) => collections.includes(all[0]!.id))
  expect(study.map(({ title }) => title).sort()).toEqual(['Boats', 'Kites', 'Mine'])
})

it('reads a copy of an older version, and leaves out names that make no sense', async () => {
  const old = device('older')
  old.history.add(video('kites_00001', 'Kites'), best, join(old.saveFolder, NAME))
  await old.backups.save({ withTexts: false })
  forge((content) => delete content['collections'])
  const pc = device('newer')
  expect(await pc.backups.open()).toMatchObject({ status: 'ok', videos: 1, collections: 0 })
  forge((content) => {
    content['collections'] = ['', 5, 'a'.repeat(200), 'Good']
    Object.assign((content['history'] as object[])[0]!, { collections: 'no list' })
  })
  expect(await pc.backups.open()).toMatchObject({ videos: 1, collections: 1 })
  expect(await pc.backups.addVideos()).toEqual({ added: 1, missing: 1, texts: 0 })
  expect(pc.history.collections.list()).toMatchObject([{ name: 'Good' }])
})

it('brings the favourites along, and keeps them apart from a collection with their name', async () => {
  const old = device('loved')
  const [kites, boats] = ['kites', 'boats'].map((name) =>
    old.history.add(video(`${name}_00001`, name), best, `C:\\${name}.mp4`),
  ) as [number, number]
  old.history.collections.put(FAVOURITES.id, [kites])
  old.history.collections.change({ do: 'add', name: FAVOURITES.name, videos: [boats] })
  await old.backups.save({ withTexts: false })
  const fresh = device('loved-too')
  expect(await fresh.backups.open()).toMatchObject({ videos: 2, collections: 1 })
  await fresh.backups.addVideos()
  const [own] = fresh.history.collections.list()
  const inIt = (id: number) =>
    fresh.history.list().flatMap((one) => (one.collections.includes(id) ? one.title : []))
  expect(inIt(FAVOURITES.id)).toEqual(['kites'])
  expect(inIt(own!.id)).toEqual(['boats'])
})
