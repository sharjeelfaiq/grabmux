import type {
  DownloadEvent,
  GrabmuxApi,
  NoticePage,
  QueueState,
  RequestInput,
  RequestName,
  RequestOutput,
} from '@shared/api'
import { DOWNLOAD_EVENT, LINK_EVENT, PAGE_EVENT, QUEUE_EVENT } from '@shared/events'

type Ask = (name: RequestName, input: unknown) => Promise<unknown>
/** Answers with a function that stops listening. */
type Listen = (event: string, listener: (message: unknown) => void) => () => void

/** Gives the screens one function for each request, whatever carries the messages. */
export function createClient(askBackend: Ask, listen: Listen): GrabmuxApi {
  const ask = <N extends RequestName>(name: N, input: RequestInput<N>) =>
    askBackend(name, input) as Promise<RequestOutput<N>>
  return {
    checkLink: (text) => ask('link:check', { text }),
    takeLink: () => ask('link:take', undefined),
    copyLink: (input) => ask('link:copy', input),
    readDetails: (text, withoutSignIn) => ask('video:details', { text, withoutSignIn }),
    startDownload: (input) => ask('download:start', input),
    cancelDownload: (input) => ask('download:cancel', input),
    mergeAgain: (input) => ask('download:merge-again', input),
    deleteFiles: (input) => ask('download:delete-files', input),
    getQueue: () => ask('queue:get', undefined),
    addToQueue: (input) => ask('queue:add', input),
    addLinksToQueue: (input) => ask('queue:add-links', input),
    saveLink: (input) => ask('queue:save-link', input),
    allowData: (input) => ask('queue:allow-data', input),
    startQueue: () => ask('queue:start', undefined),
    moveInQueue: (input) => ask('queue:move', input),
    getQueuedVideo: (input) => ask('queue:video', input),
    changeInQueue: (input) => ask('queue:change', input),
    restoreQueue: () => ask('queue:restore', undefined),
    removeFromQueue: (input) => ask('queue:remove', input),
    retryInQueue: (input) => ask('queue:retry', input),
    cancelInQueue: (input) => ask('queue:cancel', input),
    getUnfinished: () => ask('unfinished:get', undefined),
    deleteUnfinished: (input) => ask('unfinished:delete', input),
    getHistory: () => ask('history:get', undefined),
    openFromHistory: (input) => ask('history:open', input),
    removeFromHistory: (input) => ask('history:remove', input),
    clearHistory: () => ask('history:clear', undefined),
    restoreHistory: () => ask('history:restore', undefined),
    forgetRemoved: (input) => ask('removed:forget', input),
    getPicture: (input) => ask('picture:get', input),
    openDownload: (input) => ask('download:open', input),
    showLog: (input) => ask('log:show', input),
    readClipboard: () => ask('clipboard:read', undefined),
    takeCopiedLink: () => ask('clipboard:take-link', undefined),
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
    useEngineChannel: (input) => ask('engines:use-channel', input),
    getSession: () => ask('session:get', undefined),
    addSession: () => ask('session:add', undefined),
    deleteSession: () => ask('session:delete', undefined),
    getOutage: () => ask('outage:get', undefined),
    closeOutage: (input) => ask('outage:close', input),
    openFeedback: () => ask('feedback:open', undefined),
    openWebsite: (input) => ask('website:open', input),
    openReport: () => ask('report:open', undefined),
    openExtension: (input) => ask('session:open-extension', input),
    chooseSaveFolder: () => ask('folder:choose', undefined),
    setSettings: (input) => ask('settings:set', input),
    onDownloadEvent: (listener) =>
      listen(DOWNLOAD_EVENT, (message) => listener(message as DownloadEvent)),
    onQueueChange: (listener) => listen(QUEUE_EVENT, (message) => listener(message as QueueState)),
    onLinkWaiting: (listener) => listen(LINK_EVENT, () => listener()),
    onOpenPage: (listener) => listen(PAGE_EVENT, (message) => listener(message as NoticePage)),
  }
}
