import { join } from 'node:path'
import { app, BrowserWindow, dialog, session } from 'electron'
import { APP_NAME } from '@shared/app-info'
import { APP_URL, registerAppScheme, serveApp } from './app-protocol'
import { openDatabase } from './database/open-database'
import {
  applyContentSecurityPolicy,
  blockNavigation,
  contentSecurityPolicy,
  denyPermissions,
  secureWebPreferences,
} from './security'

const devServerUrl = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL']

registerAppScheme()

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
  blockNavigation(window.webContents)
  window.once('ready-to-show', () => window.show())
  void window.loadURL(devServerUrl ?? APP_URL)
}

void app.whenReady().then(() => {
  try {
    const database = openDatabase(join(app.getPath('userData'), 'grabmux.db'))
    app.once('quit', () => database.close())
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
