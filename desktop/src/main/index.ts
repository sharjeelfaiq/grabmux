import { dirname, join } from 'node:path'
import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  nativeTheme,
  Notification,
  powerSaveBlocker,
  safeStorage,
  screen,
  session,
  shell,
} from 'electron'
import {
  DOWNLOAD_EVENT,
  LINK_EVENT,
  PAGE_EVENT,
  QUEUE_EVENT,
  type DownloadEvent,
} from '@shared/api'
import { APP_ID, APP_NAME } from '@shared/app-info'
import { linkFromAddress } from '@shared/video-link'
import { APP_URL, registerAppScheme, serveApp } from './app-protocol'
import { Backend } from '@shared/backend/backend'
import { connectBackend } from './backend/connect'
import { Connection } from './connection/connection'
import { askBeforeClosing } from './close-guard'
import { deleteFile } from './delete-file'
import { askToClose, createDialogs } from './dialogs'
import { openDatabase } from './database/open-database'
import { FailedStore } from '@shared/backend/database/failed'
import { HistoryStore } from '@shared/backend/database/history'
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
import { createEngineUpdates } from './engines/create-updates'
import { AppUpdates } from '@shared/backend/app-updates'
import { OutageNotice } from '@shared/backend/outage-notice'
import { loadUpdater } from './app-updates'
import { encryptedFiles } from './encrypted-files'
import { createKeepAwake } from './keep-awake'
import { licenceFiles } from './licences'
import { createCopyWatch, newCopies } from './copied-links'
import { watchFile, watchMetered } from './metered'
import { createNotifier } from './notifications'
import { removeOldProgramFolders } from './platform/program-folder'
import { OwnConnection } from '@shared/backend/proxy/own-connection'
import { Sessions } from '@shared/backend/session/sessions'
import {
  applyContentSecurityPolicy,
  blockNavigation,
  contentSecurityPolicy,
  denyPermissions,
  disableSpellChecker,
  secureWebPreferences,
} from './security'
import { showOnTaskbar } from './taskbar'
import { Outside } from './outside/outside'
import { terminalIn } from './terminal/connection'
import { Terminals } from './terminal/terminals'
import { SponsorBlock } from '@shared/backend/sponsor-block'
import { fetchCover, fetchPicture } from '@shared/backend/video/fetch-picture'
import { windowColours } from './window-colours'
import { MIN_SIZE, startSize } from './window-size'

const devServerUrl = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL']

// Without it Windows does not show notifications. A development copy has no Start menu entry.
app.setAppUserModelId(app.isPackaged ? APP_ID : process.execPath)

registerAppScheme()

// A second copy would share the database and the save folder with the first one.
const isOnlyCopy = app.requestSingleInstanceLock()
if (!isOnlyCopy) app.quit()

let mainWindow: BrowserWindow | undefined
let backend: Backend | undefined
let terminals: Terminals | undefined
/** Nothing can be opened any more. */
let isEnding = false
app.once('will-quit', () => (isEnding = true))
let checkForUpdates = () => {}

/** Windows puts the address that opened Grabmux among the arguments. */
const linkIn = (args: string[]) => args.map(linkFromAddress).find((link) => link !== undefined)
/** Waits until the page asks for it, because the page may still be loading. */
let waitingLink = linkIn(process.argv)

function createWindow(): void {
  const window = new BrowserWindow({
    title: APP_NAME,
    ...startSize(screen.getPrimaryDisplay().workAreaSize),
    minWidth: MIN_SIZE.width,
    minHeight: MIN_SIZE.height,
    show: false,
    autoHideMenuBar: true,
    // The page fills the whole window, and Windows draws its three buttons on top.
    titleBarStyle: 'hidden',
    ...windowColours(nativeTheme.shouldUseDarkColors),
    webPreferences: {
      ...secureWebPreferences,
      preload: join(import.meta.dirname, '../preload/index.cjs'),
    },
  })
  mainWindow = window
  const recolour = () => {
    const { backgroundColor, titleBarOverlay } = windowColours(nativeTheme.shouldUseDarkColors)
    window.setBackgroundColor(backgroundColor)
    window.setTitleBarOverlay(titleBarOverlay)
  }
  nativeTheme.on('updated', recolour)
  window.once('closed', () => {
    nativeTheme.off('updated', recolour)
    mainWindow = undefined
  })
  const work = backend
  if (work) {
    askBeforeClosing(window, work, () => askToClose(window, work.isRecording))
  }
  blockNavigation(window.webContents)
  window.once('ready-to-show', () => {
    window.show()
    checkForUpdates()
  })
  void window.loadURL(devServerUrl ?? APP_URL)
}

const dialogs = createDialogs(() => mainWindow)

function startBackend(): void {
  const data = app.getPath('userData')
  const database = openDatabase(join(data, 'grabmux.db'))
  app.once('quit', () => database.close())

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
  if (!testPrograms) checkForUpdates = () => void updates.check().catch(() => undefined)
  const sessions = new Sessions(data, secrets)
  void sessions.cleanUp().catch(() => undefined)
  void removeOldProgramFolders()
  nativeTheme.themeSource = settings.get().theme
  const showNotification = createNotifier(
    () => mainWindow,
    (text) => new Notification(text),
  )
  const readClipboard = () => clipboard.readText()
  const readNewCopy = newCopies(readClipboard)
  const watchCopies = createCopyWatch(
    readClipboard,
    () => mainWindow?.isFocused() ?? false,
    (link) =>
      showNotification(
        { title: 'You copied a video link', body: 'Click here to save the video with Grabmux.' },
        (window) => {
          waitingLink = link
          window.webContents.send(LINK_EVENT)
        },
      ),
  )
  watchCopies(settings.get().copiedLinks)
  // Window tests say themselves what the connection costs.
  const testConnection = app.isPackaged ? undefined : process.env['GRABMUX_TEST_CONNECTION']
  const ownFolders = app.isPackaged ? [data, dirname(app.getPath('exe'))] : [data]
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
    history: new HistoryStore(database),
    failed: new FailedStore(database),
    kept: new KeptListStore(database),
    pictures: new PictureStore(database, (videoId, address) =>
      fetchPicture(videoId, address, fetch),
    ),
    sponsorBlock: new SponsorBlock({ fetch }),
    fetchCover: (videoId, addresses) => fetchCover(videoId, addresses, fetch),
    openFile: (file) => shell.openPath(file),
    deleteFile: (file, savedAt) => deleteFile(file, savedAt, (file) => shell.trashItem(file)),
    openPage: (address) => shell.openExternal(address),
    showInFolder: (file) => shell.showItemInFolder(file),
    dragFile: async (file) => {
      const icon = await app.getFileIcon(file)
      mainWindow?.webContents.startDrag({ file, icon })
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
    watchConnection: testConnection ? watchFile(testConnection) : watchMetered(),
    logFolder: join(data, 'logs'),
    ownFolders,
    send: (event: DownloadEvent) => {
      terminals?.outside.hear(event)
      if (!mainWindow) return
      showOnTaskbar(mainWindow, event)
      mainWindow.webContents.send(DOWNLOAD_EVENT, event)
    },
    sendQueue: (queue) => {
      terminals?.outside.hearQueue(queue)
      mainWindow?.webContents.send(QUEUE_EVENT, queue)
    },
    // Without a window nobody would see it.
    mayStartQueue: () => mainWindow !== undefined,
    keepAwake: createKeepAwake(powerSaveBlocker),
    notify: (notice) =>
      showNotification(notice, (window) => window.webContents.send(PAGE_EVENT, notice.page)),
  })
  backend = work
  terminals = new Terminals(new Outside({ backend, settings, ownFolders }), {
    version: app.getVersion(),
    hasWindow: () => mainWindow !== undefined,
    quit: () => {
      isEnding = true
      void work.stopEverything().finally(() => app.quit())
    },
  })
  connectBackend(backend, devServerUrl ?? APP_URL)
}

app.on('second-instance', (_event, args) => {
  // This one is on its way out, so the next one answers.
  if (isEnding) return app.relaunch({ args: args.slice(1) })
  const terminal = terminalIn(args)
  if (terminal) return void app.whenReady().then(() => terminals?.answer(terminal))
  const link = linkIn(args)
  if (link) waitingLink = link
  if (!mainWindow) return void app.whenReady().then(() => mainWindow ?? createWindow())
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.focus()
  if (link) mainWindow.webContents.send(LINK_EVENT)
})

void app.whenReady().then(() => {
  if (!isOnlyCopy) return
  try {
    startBackend()
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    dialog.showErrorBox('Grabmux could not open its settings', reason)
    app.exit(1)
    return
  }

  const policy = contentSecurityPolicy(devServerUrl)
  denyPermissions(session.defaultSession)
  disableSpellChecker(session.defaultSession)
  if (devServerUrl) applyContentSecurityPolicy(session.defaultSession, policy)
  else serveApp(join(import.meta.dirname, '../renderer'), policy)
  const terminal = terminalIn(process.argv)
  if (terminal) void terminals?.answer(terminal)
  else createWindow()
})

app.on('window-all-closed', () => app.quit())
