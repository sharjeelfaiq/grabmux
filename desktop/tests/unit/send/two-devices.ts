import { createHash, X509Certificate } from 'node:crypto'
import { appendFileSync, createReadStream, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { Agent, request, type RequestOptions } from 'node:https'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { TLSSocket } from 'node:tls'
import type { SendState } from '@shared/api'
import type { Database } from '@shared/backend/database/database'
import { DeviceStore } from '@shared/backend/database/devices'
import { HistoryStore } from '@shared/backend/database/history'
import { PictureStore } from '@shared/backend/database/pictures'
import { SettingsStore } from '@shared/backend/database/settings'
import { TextStore } from '@shared/backend/database/texts'
import { LineError, type Line, type Place } from '@shared/backend/send/line'
import { PhoneSide } from '@shared/backend/send/phone-side'
import { PcSide } from '@shared/backend/send/pc-side'
import type { SendOptions } from '@shared/backend/send/sending'
import { openDatabase, textsIn } from '../../../src/main/database/open-database'
import { sha256 } from '../../../src/main/engines/record'
import { fingerprintOf, newIdentity, type Identity } from '../../../src/main/send/certificate'
import { openDoor } from '../../../src/main/send/door'

export const HERE = '127.0.0.1'
const pinOf = ({ cert }: Identity) => fingerprintOf(new X509Certificate(cert).raw)

/** A device with a save folder and lists of its own. */
export function device(name: string) {
  const folder = mkdtempSync(join(tmpdir(), 'grabmux-send-'))
  const saveFolder = join(folder, 'Videos')
  mkdirSync(saveFolder)
  const database: Database = openDatabase(':memory:')
  const history = new HistoryStore(database)
  const states: SendState[] = []
  const options: SendOptions = {
    history,
    pictures: new PictureStore(database, () => Promise.resolve(null)),
    settings: new SettingsStore(database, saveFolder),
    texts: new TextStore(textsIn(':memory:')),
    devices: new DeviceStore(database),
    ownFolders: [],
    name,
    sumOf: sha256,
    keepAwake: () => undefined,
    changed: (state) => void states.push(state),
  }
  const save = (id: string, file: string, content: Buffer | string) => {
    const path = join(saveFolder, file)
    writeFileSync(path, content)
    history.add({ id, title: `Title of ${id}`, durationSeconds: 5 }, { kind: 'compatible' }, path)
    return history.list().find(({ videoId }) => videoId === id)!.id
  }
  return { options, states, saveFolder, folder, save, identity: newIdentity() }
}
type Device = ReturnType<typeof device>

/** What Sending.kt does on a phone. The address of the PC is always this computer. */
export function nodeLine(identity: Identity, hooks: { cutAfter?: number } = {}): Line {
  const running = new Set<{ destroy: () => void }>()
  // Like OkHttp, which uses a connection for more than one call.
  const agent = new Agent({ keepAlive: true })
  const send = (to: Place, options: RequestOptions, body?: string | NodeJS.ReadableStream) =>
    new Promise<import('node:http').IncomingMessage>((done, fail) => {
      const lost = () => fail(new LineError(null))
      const asking = request(
        {
          ...{ host: HERE, port: to.port, agent, rejectUnauthorized: false },
          ...{ key: identity.key, cert: identity.cert, ...options },
        },
        (response) => {
          if (response.statusCode === 200) return done(response)
          response.resume()
          fail(new LineError(response.statusCode ?? null))
        },
      )
      running.add(asking)
      asking.on('error', lost).on('close', () => running.delete(asking))
      asking.on('socket', (socket) => {
        const secure = socket as TLSSocket
        const check = () => {
          // A session that goes on was checked when it began.
          if (secure.isSessionReused()) return
          if (fingerprintOf(secure.getPeerCertificate().raw) !== to.pin) asking.destroy()
        }
        if (!asking.reusedSocket) secure.once('secureConnect', check)
      })
      if (typeof body === 'string' || !body) asking.end(body)
      else body.on('error', lost).pipe(asking)
    })
  return {
    me: () => Promise.resolve(pinOf(identity)),
    call: async (to, name, text) => {
      const response = await send(to, { method: 'POST', path: `/call/${name}` }, text)
      let reply = ''
      for await (const piece of response) reply += String(piece)
      return reply
    },
    get: async (to, path, { file, from, moved }) => {
      const response = await send(to, { path: `/file/${path}?from=${from}` })
      let bytes = from
      try {
        for await (const piece of response as AsyncIterable<Buffer>) {
          appendFileSync(file, piece)
          moved((bytes += piece.length))
          if (hooks.cutAfter && bytes > hooks.cutAfter) {
            delete hooks.cutAfter
            response.destroy()
          }
        }
      } catch {
        throw new LineError(null)
      }
    },
    put: async (to, path, { file, from, total, moved }) => {
      let bytes = from
      const source = createReadStream(file, { start: from }).on('data', (piece) => {
        moved((bytes += piece.length))
        if (!hooks.cutAfter || bytes < hooks.cutAfter) return
        delete hooks.cutAfter
        for (const one of running) one.destroy()
      })
      const headers = { 'Content-Length': total - from }
      await send(to, { method: 'PUT', path: `/file/${path}?from=${from}`, headers }, source)
    },
    stop: () => {
      running.forEach((one) => one.destroy())
      agent.destroy()
    },
  }
}

export const pcOf = (pc: Device, port?: number, patienceMs?: number) =>
  new PcSide(pc.options, (side) =>
    openDoor(side, {
      identity: () => Promise.resolve(pc.identity),
      test: { host: HERE, ...(port !== undefined && { port }), ...(patienceMs && { patienceMs }) },
    }),
  )

export const phoneOf = (phone: Device, hooks?: { cutAfter?: number }) =>
  new PhoneSide(
    phone.options,
    nodeLine(phone.identity, hooks),
    () => new Promise((done) => setTimeout(done, 5)),
  )

export async function until(isTrue: () => unknown): Promise<void> {
  for (let tries = 0; !isTrue(); tries++) {
    if (tries > 1000) throw new Error('It did not happen')
    await new Promise((done) => setTimeout(done, 10))
  }
}

/** The camera reads the code. The user says yes if the phone does not know the PC yet. */
export async function readCode(phone: PhoneSide, address: string, ids: number[] = []) {
  const { step } = await phone.open({ ids, address })
  if (step === 'connect') phone.answer(true)
}

/** Both users compare the digits and say yes. */
export async function pair(pc: PcSide, phone: PhoneSide): Promise<void> {
  await until(() => pc.state.step === 'compare' && phone.state.step === 'compare')
  pc.answer(true)
  phone.answer(true)
  await until(() => pc.state.step !== 'compare' && phone.state.step !== 'compare')
}

export const sha = (content: Buffer) => createHash('sha256').update(content).digest('hex')
