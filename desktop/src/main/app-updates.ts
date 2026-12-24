import type { Updater } from '@shared/backend/app-updates'

/** Loads electron-updater. It is loaded late, because it would slow the start down. */
export async function loadUpdater(testConfig?: string): Promise<Updater> {
  const { autoUpdater } = (await import('electron-updater')).default
  autoUpdater.logger = null
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = false
  autoUpdater.disableWebInstaller = true
  // electron-updater sends a random number that stays the same for this PC. Hide it.
  autoUpdater.requestHeaders = { 'x-user-staging-id': 'none' }
  if (testConfig) {
    autoUpdater.forceDevUpdateConfig = true
    autoUpdater.updateConfigPath = testConfig
  }
  return autoUpdater
}
