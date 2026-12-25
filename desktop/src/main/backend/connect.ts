import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import { requests, type RequestName } from '@shared/api'
import { answerRequest } from '@shared/backend/answer-request'
import type { Backend } from '@shared/backend/backend'

/** Listens for the window's requests. Only the app's own page is answered. */
export function connectBackend(backend: Backend, pageUrl: string): void {
  const { protocol, host } = new URL(pageUrl)
  const isOwnPage = ({ senderFrame }: IpcMainInvokeEvent) => {
    if (!senderFrame || senderFrame.parent) return false
    const url = new URL(senderFrame.url)
    return url.protocol === protocol && url.host === host
  }
  for (const name of Object.keys(requests) as RequestName[]) {
    ipcMain.handle(name, (event, message: unknown) => {
      if (!isOwnPage(event)) throw new Error('The backend refused an unknown page')
      return answerRequest(backend, name, message)
    })
  }
}
