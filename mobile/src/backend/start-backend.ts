import {
  DOWNLOAD_EVENT,
  LINK_EVENT,
  PAGE_EVENT,
  QUEUE_EVENT,
  SOUND_EVENT,
  type NoticePage,
  type RequestName,
} from '@shared/api'
import { answerRequest } from '@shared/backend/answer-request'
import { AppUpdates } from '@shared/backend/app/app-updates'
import { Backend } from '@shared/backend/backend'
import { FailedStore } from '@shared/backend/database/failed'
import { Crashes } from '@shared/backend/problems/crashes'
import { GoodCopies } from '@shared/backend/database/good-copies'
import { HistoryStore } from '@shared/backend/database/history'
import { KeptListStore } from '@shared/backend/database/kept-lists'
import { PictureStore } from '@shared/backend/database/pictures'
import { SettingsStore } from '@shared/backend/database/settings'
import { TextStore } from '@shared/backend/database/texts'
import { UnfinishedStore } from '@shared/backend/database/unfinished'
import { keepPrograms, type Programs } from '@shared/backend/engines/programs'
import { latestRelease, previewOf, type Fetch } from '@shared/backend/engines/releases'
import { Renewal } from '@shared/backend/engines/renewal'
import { EngineUpdates } from '@shared/backend/engines/updates'
import { OutageNotice } from '@shared/backend/problems/outage-notice'
import { OwnConnection } from '@shared/backend/internet/own-connection'
import type { ChosenFile } from '@shared/backend/options'
import { QueueStore } from '@shared/backend/queue/queue-store'
import type { SecretFiles } from '@shared/backend/sign-in/session-store'
import { Sessions } from '@shared/backend/sign-in/sessions'
import { SponsorBlock } from '@shared/backend/parts/sponsor-block'
import { fetchCover, fetchPicture } from '@shared/backend/files/fetch-picture'
import { createClient } from '@shared/client'
import { isStatus } from '@shared/facts/statuses/status'
import * as Clipboard from 'expo-clipboard'
import { join } from 'node:path'
import { Appearance, AppState, Linking } from 'react-native'
import engine, { type Opened } from '../../modules/grabmux-engine'
import { databaseFiles, openDatabase, textsIn } from './open-database'
import { EngineStore, YT_DLP } from './engine-store'
import { selfTest } from './self-test'
import { DOWNLOADS, filesBeside, readBeside, renameFile, savedFile } from '../platform/saving'
import { showText } from '../features/app/text-store'
import { createUpdater, type Web } from './app-updater'
import { pickSessionFile } from './chosen-file'
import { connectionPort } from './connection'
import { showEnd } from './end-notice'
import { Events } from './events'
import { linkIn } from './opened-link'
import { engineInfo, LICENCES } from './own-programs'
import { createPhoneSending } from './phone-sending'
import { PlannedNotice } from './planned-notice'
import { QueueAlarm } from './queue-alarm'
import { createSaveStatus, statusPicture } from './save-status'
import { WorkNotice } from './work-notice'

/** Any app can open Grabmux and write something here. */
const isNoticePage = (page: string): page is NoticePage => page === 'download' || page === 'queue'

export const DATABASE_NAME = 'grabmux.db'

interface StartOptions {
  version: string
  /** False for test versions, which are never replaced by a release. */
  isRelease: boolean
  /** Used by tests that replace YouTube with a server on the same computer. */
  changePrograms?: (programs: Programs) => Programs
  /** Replaces the waiting times after a lost connection in tests. */
  retrySleep?: string
  databaseName?: string
  web?: Web
}

/** Opens the settings and makes the backend ready, as src/main/index.ts does on Windows. */
export function startBackend(options: StartOptions) {
  const { files } = engine.folders()
  const events = new Events()
  const name = options.databaseName ?? DATABASE_NAME
  const database = openDatabase(name, files)
  new GoodCopies(database, databaseFiles, `${files}/${name}`).start()
  const store = new EngineStore()
  const settings = new SettingsStore(database, DOWNLOADS, {
    // Many phones cannot play the best formats of YouTube smoothly, or at all.
    defaultQuality: { kind: 'compatible' },
  })

  const secrets: SecretFiles = {
    write: (file, text) => engine.writeSecret(file, text),
    read: (file) => engine.readSecret(file),
  }
  const connection = new OwnConnection(settings, connectionPort, secrets, join(files, 'proxy.bin'))
  const isConnected = connection.apply()
  const request: Fetch = async (url, init) => {
    await isConnected
    return fetch(url, init)
  }

  const programs = keepPrograms(() => store.prepare())
  const loadPrograms = async () => {
    const found = await programs.load()
    return options.changePrograms?.(found) ?? found
  }
  const updates = new EngineUpdates({
    engines: ['yt-dlp'],
    programs: loadPrograms,
    newest: (_name, channel) =>
      latestRelease(channel === 'preview' ? previewOf(YT_DLP) : YT_DLP, request),
    install: (_name, release) => programs.lookAgainAfter(store.install(release, selfTest)),
    previousVersions: async () => {
      const version = await store.previousVersion()
      return version ? { 'yt-dlp': version } : {}
    },
    usePrevious: () => programs.lookAgainAfter(store.usePrevious()),
    useStable: () => programs.lookAgainAfter(store.useStable()),
  })
  const renewal = new Renewal({ updates, settings })
  const sessions = new Sessions(files, secrets)
  void sessions.cleanUp().catch(() => undefined)

  let waitingLink: string | undefined
  let waitingFile: string | undefined
  /** A copy of the cookie file that the user chose. It must not stay. */
  let pickedFile: ChosenFile | null = null
  const work: WorkNotice = new WorkNotice(
    () => backend.running,
    () => pictures,
    () => {
      if (AppState.currentState !== 'active') return backend.setTimeOver(true)
      work.goOn()
      work.keepAwake(backend.isDownloading)
    },
  )
  AppState.addEventListener('change', (state) => {
    if (state !== 'active') return
    work.goOn()
    alarm.setAgain()
    backend.setTimeOver(false)
    backend.lookForInternet()
  })
  const alarm = new QueueAlarm(
    () => backend.startPlanned(),
    () => backend.nextLook,
    () => backend.nextCheck,
    () => settings.get(),
  )
  const planned = new PlannedNotice()
  const isWoken = engine.isWoken()
  const applyTheme = (theme: 'system' | 'light' | 'dark') =>
    Appearance.setColorScheme(theme === 'system' ? 'unspecified' : theme)
  applyTheme(settings.get().theme)

  const history = new HistoryStore(database)
  const failed = new FailedStore(database)
  const pictures = new PictureStore(database, (id, address) =>
    isStatus(id) ? statusPicture(address) : fetchPicture(id, address, request),
  )
  const backend: Backend = new Backend({
    version: options.version,
    appUpdates: new AppUpdates(options.version, () =>
      Promise.resolve(createUpdater(options.version, options.isRelease, options.web)),
    ),
    systemEndsApp: true,
    engines: engineInfo,
    licenceFiles: LICENCES,
    updates,
    renewal,
    sessions,
    outage: new OutageNotice({
      system: 'android',
      fetch: request,
      database,
      version: options.version,
      engine: async () => (await loadPrograms()).ytDlp.version,
    }),
    saveText: async (name, text) => (await engine.saveText(name, text)) !== null,
    pickText: (_ending, most) => engine.pickText(most),
    takeSharedText: async (most) => {
      const file = waitingFile
      waitingFile = undefined
      return file ? engine.readShared(file, most) : null
    },
    pickSessionFile: async () => (pickedFile = await pickSessionFile()),
    programs: () => connection.programs(loadPrograms),
    settings,
    connection,
    applyTheme,
    queue: new QueueStore(database),
    unfinished: new UnfinishedStore(database),
    history,
    texts: new TextStore(textsIn(`${files}/texts-of-${name}`)),
    failed,
    kept: new KeptListStore(database),
    pictures,
    sending: createPhoneSending({ history, pictures, settings }, database, events),
    sponsorBlock: new SponsorBlock({ fetch: request }),
    fetchCover: (id, addresses) => fetchCover(id, addresses, request),
    openFile: async (file) => {
      if (file.startsWith('licence:')) {
        showText({ title: 'Licence', text: await engine.readAsset(`licences/${file.slice(8)}`) })
      } else if (file.endsWith('.log')) {
        showText({ title: 'Log', text: await engine.readText(file) })
      } else {
        const { address, type } = savedFile(file)
        await engine.openVideo(address, type)
      }
      return ''
    },
    deleteFile: (file, savedAt) => engine.deleteSaved(savedFile(file).address, savedAt),
    renameFile,
    filesBeside,
    readBeside,
    openPage: async (address) => void (await Linking.openURL(address)),
    showInFolder: (file) => {
      const [folder] = savedFile(file).address.split('/document/')
      const isChosen = folder?.includes('/tree/')
      void engine.showFolder(isChosen && folder ? folder : null).catch(() => undefined)
    },
    takeLink: () => {
      const link = waitingLink ?? null
      waitingLink = undefined
      return link
    },
    readNewCopy: () => engine.readNewCopy(),
    readClipboard: () => Clipboard.getStringAsync(),
    writeClipboard: async (text) => void (await Clipboard.setStringAsync(text)),
    pickFolder: () => engine.pickFolder(),
    // Tests bring their own programs, and ask no site.
    ...(options.changePrograms && { queuePauseMs: 0 }),
    ...(options.retrySleep && { retrySleep: options.retrySleep }),
    watchConnection: (tell) => {
      const listener = engine.addListener('onConnection', ({ connection }) => tell(connection))
      void engine.watchConnection(true).catch(() => tell('unknown'))
      return () => {
        listener.remove()
        void engine.watchConnection(false).catch(() => undefined)
      }
    },
    logFolder: join(files, 'logs'),
    crashes: new Crashes(join(files, 'crashes.jsonl'), options.version),
    ownFolders: [],
    send: (event) => {
      work.show(event)
      events.send(DOWNLOAD_EVENT, event)
    },
    isWoken,
    howEnded: () => engine.lastEnd(),
    remindsWhenClosed: true,
    mayStartQueue: () => AppState.currentState === 'active',
    sendQueue: (queue) => {
      alarm.update(queue)
      planned.update(queue, work.isShown)
      if (queue.hold) work.wait('Downloads wait', queue.hold.message)
      else if (!backend.isDownloading) work.waitToLook(typeof queue.follow?.checking === 'number')
      events.send(QUEUE_EVENT, queue)
    },
    keepAwake: work.keepAwake,
    notify: (notice, { sound, mayShow }) => {
      // The page itself tells the user when Grabmux is in front.
      if (AppState.currentState === 'active') return sound && events.send(SOUND_EVENT, sound)
      if (mayShow) showEnd({ history, failed, pictures }, notice, sound)
    },
  })

  if (isWoken) alarm.ring()
  void backend['queue:get']().then((queue) => {
    alarm.update(queue)
    planned.update(queue, work.isShown)
  })

  const readOpened = ({ text, page, file }: Opened) => {
    const link = text && linkIn(text)
    if (link || file) {
      waitingLink = link
      waitingFile = file
      events.send(LINK_EVENT, null)
    } else if (page && isNoticePage(page)) events.send(PAGE_EVENT, page)
  }
  engine.addListener('onOpened', readOpened)
  void engine.takeOpened().then((opened) => opened && readOpened(opened))

  const ask = async (name: RequestName, input: unknown): Promise<unknown> => {
    try {
      return await answerRequest(backend, name, input)
    } finally {
      if (name === 'session:add' && pickedFile) await engine.remove(pickedFile.path)
      if (name === 'settings:set') alarm.setAgain()
    }
  }
  const client = createClient(ask, events.listen)
  return {
    backend,
    client,
    saveStatus: createSaveStatus({
      history,
      pictures,
      saveFolder: () => settings.get().saveFolder,
    }),
    lookForUpdates: () => renewal.start(),
  }
}
