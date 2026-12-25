import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { createClient } from '@shared/client'

// Only these functions reach the page. ipcRenderer itself never does.
const api = createClient(
  (name, input) => ipcRenderer.invoke(name, input),
  (event, listener) => {
    const forward = (_event: IpcRendererEvent, message: unknown) => listener(message)
    ipcRenderer.on(event, forward)
    return () => ipcRenderer.off(event, forward)
  },
)

contextBridge.exposeInMainWorld('grabmux', api)
