import { dirname, join } from 'node:path'
import {
  app,
  type BrowserWindow,
  clipboard,
  nativeTheme,
  Notification,
  powerMonitor,
  powerSaveBlocker,
  safeStorage,
  session,
  shell,
} from 'electron'
import {
  DOWNLOAD_EVENT,
  LINK_EVENT,
  PAGE_EVENT,
  QUEUE_EVENT,
  SEND_EVENT,
  type DownloadEvent,
} from '@shared/api'
import { APP_ID } from '@shared/app-info'
import { linkFromAddress } from '@shared/facts/sites/video-link'
import { aiSetup } from './ai/ai-setup'
import { terminalSetup } from './terminal/terminal-setup'
import { APP_URL, registerSchemes, serveApp } from './app/app-protocol'
import { Backend } from '@shared/backend/backend'
import { connectBackend } from './app/connect'
import { watchCrashes } from './problems/crash-watch'
import { Connection } from './internet/connection'
import { deleteFile, filesBeside, readBeside, renameFile } from './saved/saved-file'
import { createDialogs } from './window/dialogs'
import type { Database } from 'better-sqlite3'
import { openOrAsk } from './database/open-or-ask'
import { DeviceStore } from '@shared/backend/database/devices'
import { FailedStore } from '@shared/backend/database/failed'
import { HistoryStore } from '@shared/backend/database/history'
import { openTexts } from './database/open-texts'
import { KeptListStore } from '@shared/backend/database/kept-lists'
import { PictureStore } from '@shared/backend/database/pictures'
import { SettingsStore } from '@shared/backend/database/settings'
import { UnfinishedStore } from '@shared/backend/database/unfinished'
import { QueueStore } from '@shared/backend/queue/queue-store'
import { engineFolders } from './engines/folders'
import { keepPrograms, type Programs } from '@shared/backend/engines/programs'
import { EngineStore } from './engines/store'
import { engineInfo } from './engines/info'
import type { Fetch } from '@shared/backend/engines/releases'
import { Renewal } from '@shared/backend/engines/renewal'
import { createEngineUpdates } from './engines/create-updates'
import { AppUpdates } from '@shared/backend/app/app-updates'
import { OutageNotice } from '@shared/backend/problems/outage-notice'
import { loadUpdater } from './app/app-updates'
import { encryptedFiles } from './app/encrypted-files'
import { createKeepAwake } from './app/keep-awake'
import { licenceFiles } from './app/licences'
import { COPIED_NOTICE, createCopyWatch, newCopies } from './sites/copied-links'
import { watchConnection } from './internet/metered'
import { createNotifier } from './app/notifications'
import { askQuiet } from './app/quiet'
import { removeOldProgramFolders } from './platform/program-folder'
import { OwnConnection } from '@shared/backend/internet/own-connection'
import { Sessions } from '@shared/backend/sign-in/sessions'
import {
  applyContentSecurityPolicy,
  contentSecurityPolicy,
  denyPermissions,
  disableSpellChecker,
} from './window/security'
import { createPcSending } from './send/pc-sending'
import { showOnTaskbar } from './window/taskbar'
import { Outside } from './outside/outside'
import { terminalIn } from './terminal/connection'
import { Terminals } from './terminal/terminals'
import { SponsorBlock } from '@shared/backend/parts/sponsor-block'
import { fetchCover, fetchPicture } from '@shared/backend/files/fetch-picture'
import { serveSavedFiles } from './watch/saved-files'
import { bringBack } from './window/bring-back'
import type { HiddenIcon } from './window/hidden-icon'
import { openMainWindow, type Running } from './window/main-window'

const devServerUrl = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL']

// Without it Windows does not show notifications. A development copy has no Start menu entry.
app.setAppUserModelId(app.isPackaged ? APP_ID : process.execPath)

registerSchemes()

// A second copy would share the database and the save folder with the first one.
const isOnlyCopy = app.requestSingleInstanceLock()
if (!isOnlyCopy) app.quit()

let mainWindow: BrowserWindow | undefined
let hiddenIcon: HiddenIcon | undefined
let running: Running | undefined
let terminals: Terminals | undefined
/** Nothing can be opened any more. */
let isEnding = false
app.once('will-quit', () => (isEnding = true))
let checkForUpdates = () => {}

/** Windows puts the address that opened Grabmux among the arguments. */
const linkIn = (args: string[]) => args.map(linkFromAddress).find((link) => link !== undefined)
/** Waits until the page asks for it, because the page may still be loading. */
let waitingLink = linkIn(process.argv)

function showWindow(): void {
  if (!running) return
  const { window, icon } = openMainWindow(devServerUrl ?? APP_URL, running)
  mainWindow = window
  hiddenIcon = icon
  window.once('closed', () => {
    hiddenIcon = undefined
    mainWindow = undefined
  })
  window.once('ready-to-show', () => checkForUpdates())
}

const dialogs = createDialogs(() => mainWindow)
const crashes = watchCrashes(() => mainWindow)

function startBackend(database: Database): void {
  const data = app.getPath('userData')
  const engines = new EngineStore(engineFolders())
  // Window tests bring their own engine. The packaged app ignores this.
  const testPrograms = app.isPackaged ? undefined : process.env['GRABMUX_TEST_PROGRAMS']
  const programs = keepPrograms(() => engines.prepare())
  const loadPrograms = () =>
    testPrograms ? Promise.resolve(JSON.parse(testPrograms) as Programs) : programs.load()
  const settings = new SettingsStore(database, app.getPath('downloads'))
  const secrets = encryptedFiles({
    encrypt: (text) => safeStorage.encryptStringAsync(text),
    decrypt: async (saved) => (await safeStorage.decryptStringAsync(saved)).result,
  })
  const way = new Connection()
  const connection = new OwnConnection(settings, way, secrets, join(data, 'proxy.bin'))
  const isConnected = connection.apply()
  const fetch: Fetch = async (url, init) => {
    await isConnected
    return way.fetch(url, init)
  }
  const updates = createEngineUpdates(
    engines,
    programs,
    fetch,
    testPrograms ? loadPrograms : undefined,
  )
  // Runs once the window is visible, so it cannot slow the start down.
  const renewal = new Renewal({ updates, settings })
  if (!testPrograms) checkForUpdates = () => renewal.start()
  const sessions = new Sessions(data, secrets)
  void sessions.cleanUp().catch(() => undefined)
  void removeOldProgramFolders()
  nativeTheme.themeSource = settings.get().theme
  const showNotification = createNotifier(
    () => mainWindow,
    (options) => new Notification(options),
    askQuiet(app.isPackaged),
  )
  const readClipboard = () => clipboard.readText()
  const readNewCopy = newCopies(readClipboard)
  const watchCopies = createCopyWatch(
    readClipboard,
    () => mainWindow?.isFocused() ?? false,
    (link) =>
      showNotification(COPIED_NOTICE, (window) => {
        waitingLink = link
        window.webContents.send(LINK_EVENT)
      }),
  )
  watchCopies(settings.get().copiedLinks)
  const ownFolders = app.isPackaged ? [data, dirname(app.getPath('exe'))] : [data]
  const history = new HistoryStore(database)
  serveSavedFiles(history)
  const pictures = new PictureStore(database, (id, url) => fetchPicture(id, url, fetch))
  const work = new Backend({
    version: app.getVersion(),
    appUpdates: new AppUpdates(app.getVersion(), () => {
      // Only the installed app can replace itself. Window tests bring their own settings.
      if (app.isPackaged) return loadUpdater(way.request)
      const testConfig = process.env['GRABMUX_TEST_APP_UPDATE']
      return testConfig
        ? loadUpdater(way.request, testConfig)
        : Promise.reject(new Error('Not installed'))
    }),
    engines: engineInfo,
    licenceFiles: licenceFiles(),
    updates,
    renewal,
    sessions,
    outage: new OutageNotice({
      system: 'windows',
      fetch,
      database,
      version: app.getVersion(),
      engine: async () => (await loadPrograms()).ytDlp.version,
    }),
    ...dialogs,
    programs: () => connection.programs(loadPrograms),
    settings,
    connection,
    applyTheme: (theme) => (nativeTheme.themeSource = theme),
    applyCopiedLinks: watchCopies,
    queue: new QueueStore(database),
    unfinished: new UnfinishedStore(database),
    history,
    texts: openTexts(data),
    failed: new FailedStore(database),
    kept: new KeptListStore(database),
    pictures,
    sending: createPcSending(
      {
        ...{ history, pictures, settings, ownFolders, devices: new DeviceStore(database) },
        keepAwake: createKeepAwake(powerSaveBlocker),
        changed: (state) => mainWindow?.webContents.send(SEND_EVENT, state),
      },
      secrets,
      join(data, 'sending.bin'),
    ),
    sponsorBlock: new SponsorBlock({ fetch }),
    fetchCover: (id, urls) => fetchCover(id, urls, fetch),
    openFile: (file) => shell.openPath(file),
    deleteFile: (file, savedAt) => deleteFile(file, savedAt, (file) => shell.trashItem(file)),
    renameFile,
    filesBeside,
    readBeside,
    openPage: (url) => shell.openExternal(url),
    showInFolder: (file) => shell.showItemInFolder(file),
    dragFiles: async (files) => {
      const [file = ''] = files
      const icon = await app.getFileIcon(file)
      mainWindow?.webContents.startDrag({ file, files, icon })
    },
    takeLink: () => {
      const link = waitingLink ?? null
      waitingLink = undefined
      return link
    },
    readClipboard,
    readNewCopy,
    writeClipboard: (text) => clipboard.writeText(text),
    ...(testPrograms && { queuePauseMs: 0 }),
    watchConnection: watchConnection(app.isPackaged),
    aiSetup: aiSetup(app.isPackaged),
    terminalSetup: () => terminalSetup(app.isPackaged),
    logFolder: join(data, 'logs'),
    crashes,
    ownFolders,
    send: (event: DownloadEvent) => {
      terminals?.outside.hear(event)
      hiddenIcon?.hear(event)
      if (!mainWindow) return
      showOnTaskbar(mainWindow, event)
      mainWindow.webContents.send(DOWNLOAD_EVENT, event)
    },
    sendQueue: (queue) => {
      terminals?.outside.hearQueue(queue)
      hiddenIcon?.hearQueue(queue)
      mainWindow?.webContents.send(QUEUE_EVENT, queue)
    },
    // Without a window nobody would see it.
    mayStartQueue: () => mainWindow !== undefined,
    keepAwake: createKeepAwake(powerSaveBlocker),
    notify: (notice, how) =>
      showNotification(notice, (window) => window.webContents.send(PAGE_EVENT, notice.page), how),
  })
  running = { work, crashes, settings, notify: showNotification }
  powerMonitor.on('resume', () => work.lookForInternet())
  terminals = new Terminals(new Outside({ backend: work, settings, ownFolders }), {
    version: app.getVersion(),
    hasWindow: () => mainWindow !== undefined,
    quit: () => {
      isEnding = true
      void work.stopEverything().finally(() => app.quit())
    },
  })
  connectBackend(work, devServerUrl ?? APP_URL)
}

app.on('second-instance', (_event, args) => {
  // This one is on its way out, so the next one answers.
  if (isEnding) return app.relaunch({ args: args.slice(1) })
  const terminal = terminalIn(args)
  if (terminal) return void app.whenReady().then(() => terminals?.answer(terminal))
  const link = linkIn(args)
  if (link) waitingLink = link
  if (!mainWindow) return void app.whenReady().then(() => mainWindow ?? showWindow())
  bringBack(mainWindow)
  if (link) mainWindow.webContents.send(LINK_EVENT)
})

void app.whenReady().then(async () => {
  if (!isOnlyCopy) return
  const terminal = terminalIn(process.argv)
  if (!(await openOrAsk(startBackend, terminal))) return app.exit(1)

  const policy = contentSecurityPolicy(devServerUrl)
  denyPermissions(session.defaultSession)
  disableSpellChecker(session.defaultSession)
  if (devServerUrl) applyContentSecurityPolicy(session.defaultSession, policy)
  else serveApp(join(import.meta.dirname, '../renderer'), policy)
  if (terminal) void terminals?.answer(terminal)
  else showWindow()
})

app.on('window-all-closed', () => app.quit())
