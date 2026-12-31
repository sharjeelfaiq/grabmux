import { SEND_EVENT } from '@shared/api'
import type { Database } from '@shared/backend/database/database'
import { DeviceStore } from '@shared/backend/database/devices'
import { LineError, type Line, type Place } from '@shared/backend/send/line'
import { PhoneSide } from '@shared/backend/send/phone-side'
import type { SendOptions } from '@shared/backend/send/sending'
import native from '../../modules/grabmux-engine/sending'
import { savedFile } from '../platform/saving'
import type { Events } from './events'

/** A file in the app's own folders has a path, and a saved one has an address of Android. */
const addressOf = (file: string) => (file.startsWith('/') ? file : savedFile(file).address)

async function said<T>(work: Promise<T>): Promise<T> {
  try {
    return await work
  } catch (error) {
    const code = String((error as { code?: unknown } | null)?.code)
    if (code.endsWith('NOT_WRITTEN')) throw new LineError('full')
    const [, status] = /LINE_(\d+)/.exec(code) ?? []
    throw new LineError(Number(status) || null)
  }
}

const move =
  (way: 'get' | 'put'): Line['get'] =>
  async ({ host, port, pin }: Place, path, { file, from, total, moved }) => {
    const listener = native.addListener('onMoved', (event) => {
      if (event.path === path) moved(event.bytes)
    })
    try {
      await said(native[way](host, port, pin, path, addressOf(file), from, total))
    } finally {
      listener.remove()
    }
  }

const line: Line = {
  me: () => native.me(),
  call: ({ host, port, pin }, name, text) => said(native.call(host, port, pin, name, text)),
  get: move('get'),
  put: move('put'),
  stop: () => void native.stop().catch(() => undefined),
}

/** Sending as the phone does it: it asks, and the PC answers. */
export function createPhoneSending(
  options: Pick<SendOptions, 'history' | 'pictures' | 'settings' | 'texts'>,
  database: Database,
  events: Events,
): PhoneSide {
  let isOn = false
  return new PhoneSide(
    {
      ...options,
      devices: new DeviceStore(database),
      ownFolders: [],
      name: native.name(),
      sumOf: (file) => native.sum(addressOf(file)),
      keepAwake: (hasWork) => {
        if (hasWork === isOn) return
        isOn = hasWork
        void native.keepScreenOn(hasWork).catch(() => undefined)
      },
      changed: (state) => events.send(SEND_EVENT, state),
    },
    line,
  )
}
