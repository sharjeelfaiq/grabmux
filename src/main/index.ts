import { join } from 'node:path'
import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  screen,
  session,
  shell,
  type OpenDialogOptions,
} from 'electron'
import { DOWNLOAD_EVENT, type DownloadEvent } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { APP_URL, registerAppScheme, serveApp } from './app-protocol'
import { Backend } from './backend/backend'
import { connectBackend } from './backend/connect'
import { askBeforeClosing } from './close-guard'
import { openDatabase } from './database/open-database'
import { SettingsStore } from './database/settings'
import { engineFolders } from './engines/folders'
import { EngineStore, type Programs } from './engines/store'
import {
  applyContentSecurityPolicy,
  blockNavigation,
  contentSecurityPolicy,
  denyPermissions,
  secureWebPreferences,
} from './security'
import { MIN_SIZE, startSize } from './window-size'

const devServerUrl = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL']

registerAppScheme()

// A second copy would share the database and the save folder with the first one.
const isOnlyCopy = app.requestSingleInstanceLock()
if (!isOnlyCopy) app.quit()

let mainWindow: BrowserWindow | undefined
let backend: Backend | undefined

function createWindow(): void {
  const window = new BrowserWindow({
    title: APP_NAME,
    ...startSize(screen.getPrimaryDisplay().workAreaSize),
    minWidth: MIN_SIZE.width,
    minHeight: MIN_SIZE.height,
    show: false,
    backgroundColor: '#f5f5f1',
    autoHideMenuBar: true,
    webPreferences: {
      ...secureWebPreferences,
      preload: join(import.meta.dirname, '../preload/index.cjs'),
    },
  })
  mainWindow = window
  window.once('closed', () => (mainWindow = undefined))
  if (backend) {
    askBeforeClosing(window, backend, async () => {
      const { response } = await dialog.showMessageBox(window, {
        type: 'question',
        title: APP_NAME,
        message: 'A download is still running.',
        detail: 'If you close Grabmux now, the download stops.',
        buttons: ['Keep downloading', 'Stop and close'],
        defaultId: 0,
        cancelId: 0,
      })
      return response === 1
    })
  }
  blockNavigation(window.webContents)
  window.once('ready-to-show', () => window.show())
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

function startBackend(): void {
  const data = app.getPath('userData')
  const database = openDatabase(join(data, 'grabmux.db'))
  app.once('quit', () => database.close())

  const engines = new EngineStore(engineFolders())
  // Window tests bring their own engine. The packaged app ignores this.
  const testPrograms = app.isPackaged ? undefined : process.env['GRABMUX_TEST_PROGRAMS']
  let programs: Promise<Programs> | undefined
  const loadPrograms = () => {
    if (testPrograms) return Promise.resolve(JSON.parse(testPrograms) as Programs)
    // A failed start is tried again on the next request.
    programs ??= engines.prepare().catch((error: unknown) => {
      programs = undefined
      throw error
    })
    return programs
  }
  backend = new Backend({
    programs: loadPrograms,
    settings: new SettingsStore(database, app.getPath('downloads')),
    openFile: (file) => shell.openPath(file),
    showInFolder: (file) => shell.showItemInFolder(file),
    readClipboard: () => clipboard.readText(),
    pickFolder,
    logFolder: join(data, 'logs'),
    send: (event: DownloadEvent) => mainWindow?.webContents.send(DOWNLOAD_EVENT, event),
  })
  connectBackend(backend, devServerUrl ?? APP_URL)
}

app.on('second-instance', () => {
  if (mainWindow?.isMinimized()) mainWindow.restore()
  mainWindow?.focus()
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
  if (devServerUrl) applyContentSecurityPolicy(session.defaultSession, policy)
  else serveApp(join(import.meta.dirname, '../renderer'), policy)
  createWindow()
})

app.on('window-all-closed', () => app.quit())
