import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type {
  DownloadEvent,
  GrabmuxApi,
  NoticePage,
  QueueState,
  RequestInput,
  RequestName,
  RequestOutput,
} from '@shared/api'

const ask = <N extends RequestName>(name: N, input: RequestInput<N>): Promise<RequestOutput<N>> =>
  ipcRenderer.invoke(name, input) as Promise<RequestOutput<N>>

// Only these functions reach the page. ipcRenderer itself never does.
const api: GrabmuxApi = {
  checkLink: (text) => ask('link:check', { text }),
  takeLink: () => ask('link:take', undefined),
  readDetails: (text) => ask('video:details', { text }),
  startDownload: (input) => ask('download:start', input),
  cancelDownload: (input) => ask('download:cancel', input),
  mergeAgain: (input) => ask('download:merge-again', input),
  deleteFiles: (input) => ask('download:delete-files', input),
  getQueue: () => ask('queue:get', undefined),
  addToQueue: (input) => ask('queue:add', input),
  addLinksToQueue: (input) => ask('queue:add-links', input),
  startQueue: () => ask('queue:start', undefined),
  moveInQueue: (input) => ask('queue:move', input),
  removeFromQueue: (input) => ask('queue:remove', input),
  retryInQueue: (input) => ask('queue:retry', input),
  cancelInQueue: (input) => ask('queue:cancel', input),
  getUnfinished: () => ask('unfinished:get', undefined),
  deleteUnfinished: (input) => ask('unfinished:delete', input),
  getHistory: () => ask('history:get', undefined),
  openFromHistory: (input) => ask('history:open', input),
  removeFromHistory: (input) => ask('history:remove', input),
  clearHistory: () => ask('history:clear', undefined),
  getPicture: (input) => ask('picture:get', input),
  openDownload: (input) => ask('download:open', input),
  showLog: (input) => ask('log:show', input),
  readClipboard: () => ask('clipboard:read', undefined),
  getSettings: () => ask('settings:get', undefined),
  getAbout: () => ask('about:get', undefined),
  openLicence: (input) => ask('licence:open', input),
  getAppUpdate: () => ask('app-update:get', undefined),
  checkAppUpdate: () => ask('app-update:check', undefined),
  downloadAppUpdate: () => ask('app-update:download', undefined),
  installAppUpdate: () => ask('app-update:install', undefined),
  getEngines: () => ask('engines:get', undefined),
  checkEngines: () => ask('engines:check', undefined),
  installEngines: () => ask('engines:install', undefined),
  usePreviousEngine: (input) => ask('engines:use-previous', input),
  getSession: () => ask('session:get', undefined),
  addSession: () => ask('session:add', undefined),
  deleteSession: () => ask('session:delete', undefined),
  openFeedback: () => ask('feedback:open', undefined),
  openWebsite: (input) => ask('website:open', input),
  openExtension: (input) => ask('session:open-extension', input),
  chooseSaveFolder: () => ask('folder:choose', undefined),
  setSettings: (input) => ask('settings:set', input),
  onDownloadEvent: (listener) => {
    const forward = (_event: IpcRendererEvent, message: DownloadEvent) => listener(message)
    ipcRenderer.on('download:event', forward)
    return () => ipcRenderer.off('download:event', forward)
  },
  onQueueChange: (listener) => {
    const forward = (_event: IpcRendererEvent, queue: QueueState) => listener(queue)
    ipcRenderer.on('queue:event', forward)
    return () => ipcRenderer.off('queue:event', forward)
  },
  onLinkWaiting: (listener) => {
    const forward = () => listener()
    ipcRenderer.on('link:waiting', forward)
    return () => ipcRenderer.off('link:waiting', forward)
  },
  onOpenPage: (listener) => {
    const forward = (_event: IpcRendererEvent, page: NoticePage) => listener(page)
    ipcRenderer.on('page:open', forward)
    return () => ipcRenderer.off('page:open', forward)
  },
}

contextBridge.exposeInMainWorld('grabmux', api)
