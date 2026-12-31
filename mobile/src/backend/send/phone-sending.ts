import { SEND_EVENT } from '@shared/api'
import type { Database } from '@shared/backend/database/database'
import { DeviceStore } from '@shared/backend/database/devices'
import { BothSides } from '@shared/backend/send/both-sides'
import { CallingSide } from '@shared/backend/send/calling-side'
import { LineError, type Line, type Place } from '@shared/backend/send/line'
import { ListeningSide } from '@shared/backend/send/listening-side'
import type { SendOptions } from '@shared/backend/send/sending'
import native from '../../../modules/grabmux-engine/sending'
import { joinLink } from './direct-link'
import type { Events } from '../events'
import { keepScreenOn } from '../keep-screen-on'
import { addressOf, openPhoneDoor } from './phone-door'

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
  join: joinLink,
}

type Step = Parameters<SendOptions['keepAwake']>[0]

/** Sending as the phone does it: it reads the code of the other device and asks, or shows one and answers. */
export function createPhoneSending(
  options: Pick<SendOptions, 'history' | 'pictures' | 'settings' | 'texts'>,
  database: Database,
  events: Events,
): BothSides {
  const keepAwake = (step: Step) => keepScreenOn('sending', step === 'moving')
  // Only for a device that the user has paired. Nobody else may keep a phone listening that was put away.
  let isKept = false
  const keepOpen = (step: Step) => {
    const isNeeded = ['ask', 'wait', 'moving'].includes(step)
    if (isNeeded === isKept) return
    isKept = isNeeded
    void native.keepOpen(isNeeded).catch(() => undefined)
  }
  const both: SendOptions = {
    ...options,
    devices: new DeviceStore(database),
    ownFolders: [],
    name: native.name(),
    kind: 'phone',
    sumOf: (file) => native.sum(addressOf(file)),
    keepAwake,
    changed: (state) => events.send(SEND_EVENT, state),
  }
  const answering: SendOptions = {
    ...both,
    keepAwake: (step) => {
      keepAwake(step)
      keepOpen(step)
    },
  }
  return new BothSides(new CallingSide(both, line), new ListeningSide(answering, openPhoneDoor))
}
