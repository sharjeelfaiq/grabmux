import { join } from 'node:path'
import { app, BrowserWindow, dialog, session } from 'electron'
import { DOWNLOAD_EVENT, type DownloadEvent } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { APP_URL, registerAppScheme, serveApp } from './app-protocol'
import { Backend } from './backend/backend'
import { connectBackend } from './backend/connect'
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

const devServerUrl = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL']

registerAppScheme()

let mainWindow: BrowserWindow | undefined

function createWindow(): void {
  const window = new BrowserWindow({
    title: APP_NAME,
    width: 960,
    height: 680,
    minWidth: 640,
    minHeight: 520,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      ...secureWebPreferences,
      preload: join(import.meta.dirname, '../preload/index.cjs'),
    },
  })
  mainWindow = window
  window.once('closed', () => (mainWindow = undefined))
  blockNavigation(window.webContents)
  window.once('ready-to-show', () => window.show())
  void window.loadURL(devServerUrl ?? APP_URL)
}

function startBackend(): void {
  const data = app.getPath('userData')
  const database = openDatabase(join(data, 'grabmux.db'))
  app.once('quit', () => database.close())

  const engines = new EngineStore(engineFolders())
  let programs: Promise<Programs> | undefined
  const loadPrograms = () => {
    // A failed start is tried again on the next request.
    programs ??= engines.prepare().catch((error: unknown) => {
      programs = undefined
      throw error
    })
    return programs
  }
  const backend = new Backend({
    programs: loadPrograms,
    settings: new SettingsStore(database),
    defaultSaveFolder: app.getPath('downloads'),
    logFolder: join(data, 'logs'),
    send: (event: DownloadEvent) => mainWindow?.webContents.send(DOWNLOAD_EVENT, event),
  })
  connectBackend(backend, devServerUrl ?? APP_URL)
}

void app.whenReady().then(() => {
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
