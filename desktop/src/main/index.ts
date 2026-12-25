import { dirname, join } from 'node:path'
import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  nativeTheme,
  net,
  Notification,
  powerSaveBlocker,
  safeStorage,
  screen,
  session,
  shell,
  type OpenDialogOptions,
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
import { askBeforeClosing, closeQuestion } from './close-guard'
import { deleteFile } from './delete-file'
import { openDatabase } from './database/open-database'
import { FailedStore } from '@shared/backend/database/failed'
import { HistoryStore } from '@shared/backend/database/history'
import { KeptListStore } from '@shared/backend/database/kept-lists'
import { PictureStore } from '@shared/backend/database/pictures'
import { SettingsStore } from '@shared/backend/database/settings'
import { UnfinishedStore } from '@shared/backend/database/unfinished'
import { QueueStore } from '@shared/backend/queue/queue-store'
import { engineFolders } from './engines/folders'
import { selfTest } from './engines/self-test'
import { keepPrograms, type Programs } from '@shared/backend/engines/programs'
import { EngineStore, sourceOf, UPDATABLE_ENGINES } from './engines/store'
import { engineInfo } from './engines/info'
import { latestRelease, type Fetch } from '@shared/backend/engines/releases'
import { EngineUpdates } from '@shared/backend/engines/updates'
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
    askBeforeClosing(window, work, async () => {
      const { response } = await dialog.showMessageBox(window, {
        type: 'question',
        title: APP_NAME,
        ...closeQuestion(work.isRecording),
        defaultId: 0,
        cancelId: 0,
      })
      return response === 1
    })
  }
  blockNavigation(window.webContents)
  window.once('ready-to-show', () => {
    window.show()
    checkForUpdates()
  })
  void window.loadURL(devServerUrl ?? APP_URL)
}

async function pickFolder(current: string): Promise<string | null> {
  const options: OpenDialogOptions = {
    title: 'Choose where to save videos',
    defaultPath: current,
    properties: ['openDirectory'],
  }
  const { canceled, filePaths } = mainWindow
    ? await dialog.showOpenDialog(mainWindow, options)
    : await dialog.showOpenDialog(options)
  return canceled ? null : (filePaths[0] ?? null)
}

async function pickSessionFile(): Promise<string | null> {
  const options: OpenDialogOptions = {
    title: 'Choose the cookies.txt file of your spare account',
    filters: [{ name: 'Cookie file', extensions: ['txt'] }],
    properties: ['openFile', 'dontAddToRecent'],
  }
  const { canceled, filePaths } = mainWindow
    ? await dialog.showOpenDialog(mainWindow, options)
    : await dialog.showOpenDialog(options)
  return canceled ? null : (filePaths[0] ?? null)
}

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
  const fetch: Fetch = (url, init) => net.fetch(url, init)
  const updates = new EngineUpdates({
    engines: UPDATABLE_ENGINES,
    programs: loadPrograms,
    newest: (name, channel) => latestRelease(sourceOf(name, channel), fetch),
    install: (name, release) =>
      programs.lookAgainAfter(engines.install(name, release, fetch, selfTest)),
    previousVersions: () => (testPrograms ? Promise.resolve({}) : engines.previousVersions()),
    usePrevious: (name) => programs.lookAgainAfter(engines.usePrevious(name)),
    useStable: () => programs.lookAgainAfter(engines.useStable()),
  })
  // Runs once the window is visible, so it cannot slow the start down.
  if (!testPrograms) checkForUpdates = () => void updates.check().catch(() => undefined)
  const sessions = new Sessions(
    data,
    encryptedFiles({
      encrypt: (text) => safeStorage.encryptStringAsync(text),
      decrypt: async (saved) => (await safeStorage.decryptStringAsync(saved)).result,
    }),
  )
  void sessions.cleanUp().catch(() => undefined)
  void removeOldProgramFolders()
  const settings = new SettingsStore(database, app.getPath('downloads'))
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
  backend = new Backend({
    version: app.getVersion(),
    appUpdates: new AppUpdates(app.getVersion(), () => {
      // Only the installed app can replace itself. Window tests bring their own settings.
      if (app.isPackaged) return loadUpdater()
      const testConfig = process.env['GRABMUX_TEST_APP_UPDATE']
      return testConfig ? loadUpdater(testConfig) : Promise.reject(new Error('Not installed'))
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
    pickSessionFile,
    programs: loadPrograms,
    settings,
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
    fetchCover: (videoId, address) => fetchCover(videoId, address, fetch),
    openFile: (file) => shell.openPath(file),
    deleteFile: (file, savedAt) => deleteFile(file, savedAt, (file) => shell.trashItem(file)),
    openPage: (address) => shell.openExternal(address),
    showInFolder: (file) => shell.showItemInFolder(file),
    takeLink: () => {
      const link = waitingLink ?? null
      waitingLink = undefined
      return link
    },
    readClipboard,
    readNewCopy,
    writeClipboard: (text) => clipboard.writeText(text),
    pickFolder,
    ...(testPrograms && { queuePauseMs: 0 }),
    watchConnection: testConnection ? watchFile(testConnection) : watchMetered(),
    logFolder: join(data, 'logs'),
    ownFolders: app.isPackaged ? [data, dirname(app.getPath('exe'))] : [data],
    send: (event: DownloadEvent) => {
      if (!mainWindow) return
      showOnTaskbar(mainWindow, event)
      mainWindow.webContents.send(DOWNLOAD_EVENT, event)
    },
    sendQueue: (queue) => mainWindow?.webContents.send(QUEUE_EVENT, queue),
    keepAwake: createKeepAwake(powerSaveBlocker),
    notify: (notice) =>
      showNotification(notice, (window) => window.webContents.send(PAGE_EVENT, notice.page)),
  })
  connectBackend(backend, devServerUrl ?? APP_URL)
}

app.on('second-instance', (_event, args) => {
  if (mainWindow?.isMinimized()) mainWindow.restore()
  mainWindow?.focus()
  const link = linkIn(args)
  if (!link) return
  waitingLink = link
  mainWindow?.webContents.send(LINK_EVENT)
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
  createWindow()
})

app.on('window-all-closed', () => app.quit())
