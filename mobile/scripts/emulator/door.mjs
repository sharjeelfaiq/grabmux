// The door of the phone for the tests of strangers: what the app says about it, the way to it over the cable, and
// connections that say whatever a test wants. The side in the app is tests/device/sending.ts.
import { connect as connectPlain } from 'node:net'
import { connect } from 'node:tls'
import { load, newIdentity } from './app-code.mjs'
import { adb, APP, check, readBytes, shell, sleep, until } from './phone.mjs'

const { nodeLine } = await load('desktop/tests/unit/send/node-line.ts')
const { targetIn } = await load('shared/src/facts/send/send-address.ts')

const HERE = '127.0.0.1'
let orders = 0

/** Everything that the app has said about its door, in the order in which it happened. */
const said = () =>
  [
    ...adb('logcat', '-d', '-v', 'raw', '-s', 'ReactNativeJS:V').matchAll(
      /^DEVICE-DOOR (\{.*\})/gm,
    ),
  ].map(([, line]) => JSON.parse(line))
/** The last state, and what else was said last. */
export const now = () => Object.assign({}, ...said())
export const reaches = (step) => until(() => now().step === step, `the phone says ${step}`, 60)

const send = (address) =>
  shell(
    `am start -n ${APP}/.MainActivity -a android.intent.action.VIEW -d 'grabmux://device-door${address}'`,
  )
export async function startApp() {
  shell(`am force-stop ${APP}`)
  send('')
  await until(() => now().done === 0, 'the app is ready to listen', 120)
}
/** What the user of the phone does: "open", "yes", "no", "close", or only "look" at the app. */
export async function order(what) {
  const number = ++orders
  send(`/${number}/${what}`)
  await until(() => now().done === number, `the phone does "${what}"`)
  const { trouble } = now()
  check(!trouble, `The phone could not do "${what}": ${trouble}`)
}

/** The port of this computer that leads to the door, as long as the code stays the same. */
let way = { address: null, place: null }
/** Where the door is, as the code on the phone says it, or as it said it before the door closed. */
export function place() {
  const { address } = now()
  if (address && address !== way.address) {
    adb('forward', '--remove-all')
    const { hosts, port, pin } = targetIn(address)
    const here = Number(adb('forward', 'tcp:0', `tcp:${port}`))
    way = { address, place: { host: HERE, port: here, pin }, hosts, phonePort: port }
  }
  check(way.place, 'The phone has shown no code')
  return way.place
}
/** Opens sending again. Everybody who was connected is gone then. */
export async function openDoor() {
  await order('open')
  await reaches('code')
  return place()
}
export const shown = () => ({ hosts: way.hosts, port: way.phonePort })

/** Every address and port at which something of the phone listens, as Linux writes it. */
export function listening() {
  return readBytes('su 0 cat /proc/net/tcp /proc/net/tcp6')
    .toString()
    .split('\n')
    .map((line) => line.trim().split(/\s+/))
    .filter(([, , , state]) => state === '0A')
    .map(([, local]) => {
      const [address, port] = local.split(':')
      // The last four bytes come in the other order. Java writes the usual addresses in the newer form.
      const bytes = address.slice(-8).match(/../g).reverse()
      const isNew = address.length > 8 && !/^0{16}FFFF0000/.test(address)
      const host = isNew
        ? `new:${address}`
        : bytes.map((byte) => Number.parseInt(byte, 16)).join('.')
      return { host, port: Number.parseInt(port, 16) }
    })
}
/** Whether something listens at this port, at any address. */
export const isOpen = (port) => listening().some((one) => one.port === port)

/** Another device in the network, with a certificate of its own. */
export function deviceThere() {
  const identity = newIdentity()
  const line = nodeLine(identity)
  const call = async (name, input) =>
    JSON.parse(await line.call(place(), name, JSON.stringify(input)))
  /** The number of HTTP with which something is answered, or null if the connection only ends. */
  const status = (work) =>
    work.then(
      () => 200,
      (error) => error.status ?? null,
    )
  const statusOf = (name, input) =>
    status(line.call(place(), name, typeof input === 'string' ? input : JSON.stringify(input)))
  return { identity, line, call, status, statusOf }
}

const wait = (socket, ms, enough) =>
  new Promise((done) => {
    let text = ''
    const start = Date.now()
    const end = (isOver) => {
      socket.destroy()
      done({ text, isOver, ms: Date.now() - start })
    }
    socket.on('data', (piece) => {
      text += piece.toString('latin1')
      if (enough?.test(text)) end(false)
    })
    socket.on('error', () => {})
    socket.on('close', () => end(true))
    setTimeout(() => end(false), ms)
  })

/**
 * A connection that does what the test wants, and what came back until its end or until it is enough. "isOver" is false if
 * the phone has not ended it in this time.
 */
export function knock(speak, { identity, ms = 15_000, enough, hear = () => {}, ...options } = {}) {
  const socket = connect({
    ...{ host: HERE, port: place().port, rejectUnauthorized: false },
    ...(identity && { key: identity.key, cert: identity.cert }),
    ...options,
  })
  socket.on('session', hear)
  socket.once('secureConnect', () => speak(socket))
  return wait(socket, ms, enough)
}
/** The same without encryption. */
export function knockPlainly(speak, ms = 15_000) {
  const socket = connectPlain(place().port, HERE)
  socket.once('connect', () => speak(socket))
  return wait(socket, ms)
}

const silent = (count) =>
  Array.from({ length: count }, () =>
    connectPlain(place().port, HERE)
      .on('error', () => {})
      .resume(),
  )
/**
 * How many are left of so many silent connections, once the phone has ended all but these. If it kept more, all of them
 * would end together when their time is over.
 */
export async function keptOf(count, wanted) {
  const sockets = silent(count)
  const left = () => sockets.filter((socket) => !socket.closed).length
  await until(() => left() <= wanted, 'the phone ends some of them', 20)
  const kept = left()
  sockets.forEach((socket) => socket.destroy())
  return kept
}
/** Opens a hundred connections at a time, because the cable has no room for more. */
export async function crowd(count) {
  for (let rest = count; rest > 0; rest -= 100) {
    const sockets = silent(Math.min(rest, 100))
    await sleep(500)
    sockets.forEach((socket) => socket.destroy())
  }
}
