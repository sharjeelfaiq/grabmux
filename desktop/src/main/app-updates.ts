import type { Updater } from '@shared/backend/app-updates'
import type { Connection } from './connection/connection'

type Request = Connection['request']
/** The part of electron-updater that asks GitHub. Its types leave it out. */
interface Asking {
  httpExecutor: { createRequest: (...args: Parameters<Request>) => ReturnType<Request> }
}

/** Loads electron-updater. It is loaded late, because it would slow the start down. */
export async function loadUpdater(request: Request, testConfig?: string): Promise<Updater> {
  const { autoUpdater } = (await import('electron-updater')).default
  autoUpdater.logger = null
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = false
  autoUpdater.disableWebInstaller = true
  // electron-updater sends a random number that stays the same for this PC. Hide it.
  autoUpdater.requestHeaders = { 'x-user-staging-id': 'none' }
  const { httpExecutor } = autoUpdater as unknown as Asking
  const usual = httpExecutor.createRequest.bind(httpExecutor)
  httpExecutor.createRequest = (...args) => request(...args) ?? usual(...args)
  if (testConfig) {
    autoUpdater.forceDevUpdateConfig = true
    autoUpdater.updateConfigPath = testConfig
  }
  return autoUpdater
}
