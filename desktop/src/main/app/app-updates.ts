import { readFileSync } from 'node:fs'
import { app } from 'electron'
import { AppUpdates, type Updater } from '@shared/backend/app/app-updates'
import updateKeys from '../../../update-keys.json' with { type: 'json' }
import type { Connection } from '../internet/connection'
import { downloadChecked, type OfferedUpdate, type UpdateKeys } from './update-signature'

type Request = Connection['request']
/** The part of electron-updater that asks GitHub. Its types leave it out. */
interface Asking {
  httpExecutor: { createRequest: (...args: Parameters<Request>) => ReturnType<Request> }
}

/** Only the installed app can replace itself. Window tests bring their own settings. */
export const createAppUpdates = (request: Request): AppUpdates =>
  new AppUpdates(app.getVersion(), () => {
    if (app.isPackaged) return loadUpdater(request)
    const testConfig = process.env['GRABMUX_TEST_APP_UPDATE']
    return testConfig
      ? loadUpdater(request, testConfig)
      : Promise.reject(new Error('Not installed'))
  })

/** Loads electron-updater. It is loaded late, because it would slow the start down. */
async function loadUpdater(request: Request, testConfig?: string): Promise<Updater> {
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
  const testKeys = testConfig && process.env['GRABMUX_TEST_UPDATE_KEYS']
  const keys = testKeys ? (JSON.parse(readFileSync(testKeys, 'utf8')) as UpdateKeys) : updateKeys
  let offered: OfferedUpdate | undefined
  return {
    async checkForUpdates() {
      const answer = await autoUpdater.checkForUpdates()
      // Anything else in latest.yml is passed on as it is.
      offered = answer?.updateInfo as OfferedUpdate | undefined
      return answer
    },
    async downloadUpdate() {
      if (!offered) throw new Error('Nothing was found')
      const facts = { installed: app.getVersion(), keys }
      await downloadChecked(offered, () => autoUpdater.downloadUpdate(), facts)
    },
    quitAndInstall: (...options) => autoUpdater.quitAndInstall(...options),
    on: (event, listener) => autoUpdater.on(event, listener),
  }
}
