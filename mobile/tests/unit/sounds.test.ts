import { AppState, type AppStateStatus } from 'react-native'
import { startBackend } from '../../src/backend/start-backend'
import { phone } from '../native/engine'
import { videoInfo } from '../video-info'
import { ended, serveVideo, until, type LocalVideo } from './helpers'

// Which sound belongs to what happens, with the real backend and the real programs.
const withEngine = phone.hasEngine ? describe : describe.skip
jest.setTimeout(20_000)

const CHOICE = { videoId: 'localvid_01', quality: { kind: 'compatible' } } as const
const LINK = 'https://youtu.be/localvid_01'
/** The local file is another video, so this one cannot be read. */
const WRONG = 'https://youtu.be/othervid_01'

let video: LocalVideo
let count = 0
const appIs = (state: AppStateStatus) => Object.assign(AppState, { currentState: state })
async function start(makeInfo?: (base: string) => object) {
  video = await serveVideo(makeInfo)
  const { client } = startBackend({
    version: '1.0.0',
    isRelease: true,
    databaseName: `sounds-${count++}.db`,
    changePrograms: video.changePrograms,
  })
  await client.readDetails(LINK)
  return client
}
beforeEach(() => {
  phone.notices = []
  phone.sounds = []
  appIs('active')
})
afterEach(() => {
  appIs('active')
  phone.freeBytes = 50e9
  video.server.closeAllConnections()
  video.server.close()
})

withEngine('the sounds', () => {
  it('are heard without a notification while the app is in front, and with one behind others', async () => {
    const client = await start()
    const save = async () => {
      const end = ended(client)
      await client.startDownload(CHOICE)
      expect(await end).toMatchObject({ type: 'finished' })
    }
    await save()
    expect(phone).toMatchObject({ sounds: ['saved'], notices: [] })
    appIs('background')
    // Two sounds are never heard at once, and this clip is saved very quickly.
    await new Promise((done) => setTimeout(done, 1000))
    await save()
    expect(phone.sounds).toHaveLength(1)
    expect(phone.notices).toEqual([
      { title: 'Saved and checked', body: 'Local: clip', page: 'download', sound: 'saved' },
    ])
    await client.setSettings({ notifications: false })
    await save()
    expect(phone.sounds).toHaveLength(1)
    expect(phone.notices).toHaveLength(1)
  })

  it('call the user when a download fails', async () => {
    const client = await start((base) => ({
      ...videoInfo(base),
      formats: videoInfo(base).formats.map((one) => ({ ...one, url: `${base}/not-there` })),
    }))
    const end = ended(client)
    await client.startDownload(CHOICE)
    expect(await end).toMatchObject({ type: 'failed' })
    expect(phone).toMatchObject({ sounds: ['needs-you'], notices: [] })
  })

  it('call the user once for a queue in which one video was not saved', async () => {
    const client = await start()
    appIs('background')
    await client.addLinksToQueue({ links: [LINK, WRONG] })
    await client.startQueue()
    await until(() => phone.notices.length > 0)
    expect(phone.notices).toMatchObject([
      { title: 'The queue has ended', body: '1 video saved, 1 not saved', sound: 'needs-you' },
    ])
  })

  it('call the user when the queue stops', async () => {
    const client = await start((base) => ({
      ...videoInfo(base),
      formats: videoInfo(base).formats.map((one) => ({ ...one, filesize: 1e9 })),
    }))
    appIs('background')
    phone.freeBytes = 10
    await client.saveLink({ link: LINK })
    await until(() => phone.notices.length > 0)
    expect(phone.notices).toMatchObject([{ title: 'The queue stopped', sound: 'needs-you' }])
  })

  it('call the user once for a planned stream that was missed', async () => {
    const client = await start()
    appIs('background')
    const startsAt = Date.now() - 60 * 60 * 1000
    const planned = { videoId: 'works_00001', title: 'Red kites', startsAt, isPremiere: false }
    await client.waitForPlanned(planned)
    // Android calls again and again, for the queue and for reminders too.
    for (let i = 0; i < 3; i++) phone.send('onReminder')
    expect(phone.notices).toMatchObject([
      { title: 'A stream was not recorded', body: 'Red kites', sound: 'needs-you' },
    ])
  })

  it('are silent when the user stops it', async () => {
    const client = await start()
    appIs('background')
    video.stalls = true
    const end = ended(client)
    const reply = await client.startDownload(CHOICE)
    if (!reply.ok) throw new Error(reply.message)
    await until(() => video.requests.length > 0)
    await client.cancelDownload({ jobId: reply.jobId, keepPartialFiles: false })
    expect(await end).toMatchObject({ type: 'cancelled' })
    expect(phone).toMatchObject({ sounds: [], notices: [] })
  })
})
