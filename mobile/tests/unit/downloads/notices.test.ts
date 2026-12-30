import type { Notice } from '@shared/backend/app/notices'
import type { QualityChoice } from '@shared/facts/video/quality'
import { AppState } from 'react-native'
import { showEnd } from '@/backend/end-notice'
import { startBackend } from '@/backend/start-backend'
import { WorkNotice } from '@/backend/work-notice'
import engine from '../../../modules/grabmux-engine'
import { phone } from '../../native/engine'

const JPEG = new Uint8Array([1, 2, 3])
const progress = { step: 'downloading', percent: 42, secondsLeft: 180, retry: null } as never
const event = { type: 'progress', jobId: 'job', progress } as const

beforeEach(() => {
  phone.notices = []
  phone.work = []
  phone.workPicture = null
})

describe('the end of a video', () => {
  const file = (name: string) => `content://media/7#${name}`
  const end = (
    notice: Partial<Notice>,
    name = 'kites.mp4',
    quality: QualityChoice = { kind: 'best' },
  ) => {
    const history = { list: () => [{ id: 7, videoId: 'kites_00001', file: file(name), quality }] }
    const failed = { list: () => [{ id: 4, videoId: 'kites_00001' }] }
    const pictures = { known: (id: string) => (id === 'kites_00001' ? JPEG : null) }
    const base = { title: 'Saved and checked', body: 'Kites', page: 'download' }
    showEnd({ history, failed, pictures } as never, { ...base, ...notice } as Notice, 'saved')
    return phone.notices.at(-1)!.video
  }
  const saved = (name: string) => ({ video: { id: 'kites_00001', file: file(name) } })

  it('has its picture, and opens or shares the file', () => {
    expect(end(saved('kites.mp4'))).toEqual({
      ...{ id: 'kites_00001', picture: 'AQID', press: 'watch 7', word: 'Watch' },
      ...{ address: 'content://media/7', type: 'video/mp4' },
    })
    expect(end(saved('kites.mp3'), 'kites.mp3', { kind: 'audio' })).toMatchObject({
      ...{ press: 'watch 7', word: 'Play', type: 'audio/mpeg' },
    })
    expect(
      end(saved('kites.jpg'), 'kites.jpg', { kind: 'files', files: ['picture'] } as never),
    ).toMatchObject({ word: 'Open photo', type: 'image/jpeg' })
    // Grabmux itself shows no text file, and other apps do.
    expect(
      end(saved('kites.txt'), 'kites.txt', { kind: 'files', files: ['text'] } as never),
    ).toMatchObject({ press: null, address: 'content://media/7' })
  })

  it('offers to try again only what can come out better', () => {
    const failure = { video: { id: 'kites_00001' } }
    expect(end({ ...failure, problem: 'server' })).toMatchObject({
      press: 'again 4',
      word: 'Try again',
      address: null,
    })
    expect(end({ ...failure, problem: 'private' })).toMatchObject({ press: null, address: null })
    // Such a download is with the unfinished ones, and first needs another folder.
    expect(end({ video: { id: 'gulls_00001' }, problem: 'disk-full' })).toMatchObject({
      press: null,
      picture: null,
    })
  })

  it('is about no video when several have ended', () => {
    end({ title: 'The queue has ended', page: 'queue' })
    expect(phone.notices.at(-1)).toMatchObject({ page: 'queue', video: null })
  })
})

describe('the running notification', () => {
  const kites = { id: 'kites_00001', title: 'Kites' }
  const work = {
    video: kites as typeof kites | undefined,
    canPause: false,
    isAskedFor: false,
    cancel: jest.fn(),
    pause: jest.fn(),
  }
  const known = jest.fn((id: string) => (id === 'kites_00001' ? JPEG : null))
  let wantsSign = true
  const notice = new WorkNotice(
    () => work,
    () => ({ known }),
    () => wantsSign,
    jest.fn(),
  )
  let now = 0
  beforeEach(() => {
    jest.spyOn(Date, 'now').mockImplementation(() => (now += 2000))
    work.video = kites
    work.canPause = false
    work.isAskedFor = false
    wantsSign = true
    notice.keepAwake(true)
  })
  afterEach(() => {
    notice.keepAwake(false)
    jest.restoreAllMocks()
  })

  it('gives Android the picture once for each video, and takes it away for one without', () => {
    const give = jest.spyOn(engine, 'showWorkPicture')
    expect(phone.workPicture).toBe('AQID')
    notice.show(event)
    expect(phone.work.at(-1)).toEqual({
      ...{ title: 'Kites', text: '42%, about 3 min left', percent: 42, isMoving: true },
      ...{ pause: null, cancel: 'Cancel', sign: null },
    })
    // Nothing is said twice.
    const { length } = phone.work
    notice.show(event)
    expect(phone.work).toHaveLength(length)
    expect(give).not.toHaveBeenCalled()

    work.video = { id: 'gulls_00001', title: 'Gulls' }
    notice.show(event)
    notice.show(event)
    expect(phone.workPicture).toBeNull()
    expect(give).toHaveBeenCalledTimes(1)
  })

  it('has Pause only for the queue, and neither line nor buttons while it waits', () => {
    work.canPause = true
    notice.show(event)
    expect(phone.work.at(-1)).toMatchObject({ pause: 'Pause', cancel: 'Cancel' })
    phone.send('onPauseWork')
    expect(work.pause).toHaveBeenCalledTimes(1)
    phone.send('onCancelWork')
    expect(work.cancel).toHaveBeenCalledTimes(1)

    notice.wait('Downloads wait', 'They wait for Wi-Fi.')
    expect(phone.work.at(-1)).toEqual({
      ...{ title: 'Downloads wait', text: 'They wait for Wi-Fi.', percent: null, isMoving: false },
      ...{ pause: null, cancel: null, sign: null },
    })
    expect(phone.workPicture).toBeNull()
  })

  it('is in the status bar while a download runs that the user has just started', () => {
    const signOf = (change: object) => {
      const now = { step: 'video', percent: 42.7, secondsLeft: 180, retry: null, ...change }
      notice.show({ ...event, progress: now as never })
      return phone.work.at(-1)!.sign
    }
    // A queue, a followed list or a planned stream has begun by itself.
    expect(signOf({})).toBeNull()
    work.isAskedFor = true
    expect(signOf({})).toBe('42%')
    expect(signOf({ percent: null })).toBe('')
    const recorded = { seconds: 754, bytes: 9 }
    expect(signOf({ percent: null, recorded })).toBe('12:34')
    // The stream has a break.
    expect(signOf({ percent: null, recorded: { ...recorded, waits: true } })).toBeNull()
    // It waits for a connection.
    expect(signOf({ retry: { attempt: 1, of: 3 } })).toBeNull()
    expect(signOf({})).toBe('42%')
    notice.wait('Downloads wait', 'They wait for Wi-Fi.')
    expect(phone.work.at(-1)!.sign).toBeNull()
    wantsSign = false
    expect(signOf({})).toBeNull()
  })

  it.each(['finished', 'failed', 'cancelled'])(
    'leaves the status bar when the download has %s, also while other work goes on',
    (type) => {
      work.isAskedFor = true
      notice.show(event)
      expect(phone.work.at(-1)).toMatchObject({ text: '42%, about 3 min left', sign: '42%' })
      notice.show({ type, jobId: 'job' } as never)
      expect(phone.work.at(-1)).toMatchObject({ text: '42%, about 3 min left', sign: null })
      const { length } = phone.work
      notice.show({ type, jobId: 'job' } as never)
      expect(phone.work).toHaveLength(length)
    },
  )
})

it('pauses the queue from the notification, and nothing starts by itself', async () => {
  AppState.currentState = 'active'
  const { client, backend } = startBackend({
    ...{ version: '1.0.0', isRelease: false, databaseName: 'notices.db' },
    // Nothing is read, so the video stays the one that is being saved.
    changePrograms: () => ({ then: undefined }) as never,
  })
  jest.spyOn(backend, 'video:details').mockImplementation(() => new Promise(() => undefined))
  const videos = ['aqz-KE-bpKQ', 'BaW_jenozKc'].map((id, place) => ({
    id,
    title: id,
    place: place + 1,
  }))
  const list = { name: 'Films', quality: { kind: 'best' }, isNumbered: false } as const
  await client.addListToQueue({ ...list, start: true, videos })
  const until = async (isTrue: () => boolean | Promise<boolean>) => {
    while (!(await isTrue())) await new Promise((done) => setTimeout(done, 10))
  }
  await until(() => phone.isWorking)
  expect(phone.work.at(-1)).toMatchObject({ title: 'aqz-KE-bpKQ', pause: 'Pause' })
  expect(backend.running.isAskedFor).toBe(false)
  phone.send('onPauseWork')
  await until(() => !phone.isWorking)
  const { items, isRunning } = await client.getQueue()
  expect(isRunning).toBe(false)
  expect(items.map(({ state }) => state)).toEqual(['waiting', 'waiting'])
  await backend.stopEverything()
})

it('counts a link that is saved with one press as started by the user, and nothing after it', async () => {
  const { client, backend } = startBackend({
    ...{ version: '1.0.0', isRelease: false, databaseName: 'asked.db' },
    changePrograms: () => ({ then: undefined }) as never,
  })
  jest.spyOn(backend, 'video:details').mockImplementation(() => new Promise(() => undefined))
  const isRunning = async () => (await client.getQueue()).isRunning
  await client.saveLink({ link: 'https://youtu.be/aqz-KE-bpKQ' })
  await client.saveLink({ link: 'https://youtu.be/BaW_jenozKc' })
  const { items } = await client.getQueue()
  const { additions } = (backend as never as { queue: { additions: { asked: number } } }).queue
  // The second one waits for the first, so it begins by itself.
  expect(additions.asked).toBe(items[0]!.id)
  phone.send('onPauseWork')
  while (await isRunning()) await new Promise((done) => setTimeout(done, 10))
  expect(additions.asked).toBeNull()
  await backend.stopEverything()
})
