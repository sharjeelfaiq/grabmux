// Strangers at the door of the phone. The app listens with the real backend, and this program comes to it over the cable of
// the emulator and says whatever a stranger might say. After each attack, a device that the user has paired still gets in.
import { createHash, randomBytes } from 'node:crypto'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deviceWith, load } from './app-code.mjs'
import {
  crowd,
  deviceThere,
  isOpen,
  keptOf,
  knock,
  knockPlainly,
  listening,
  now,
  openDoor,
  order,
  place,
  reaches,
  shown,
  startApp,
} from './door.mjs'
import { api, APP, check, runTests, shell, sleep, test, until } from './phone.mjs'

const { CallingSide } = await load('shared/src/backend/send/calling-side.ts')
const { LIMITS } = await load('shared/src/backend/send/door-answers.ts')
const { NO_LINK, PROBLEMS } = await load('shared/src/backend/send/problems.ts')
const { promiseOf } = await load('shared/src/backend/send/wire.ts')

const same = (got, wanted, what) => {
  const [a, b] = [got, wanted].map((one) => JSON.stringify(one))
  check(a === b, `${what}: ${a}, and not ${b}`)
}
const hello = (isKnown = false) => ({ version: 1, name: 'Somebody', isKnown })
const video = (name, bytes) => ({
  ...{ videoId: 'fromthepc02', title: 'Clip', quality: { kind: 'compatible' } },
  ...{ durationSeconds: 1, files: [{ title: 'Clip', name, bytes }], picture: null },
})
const folder = mkdtempSync(join(tmpdir(), 'grabmux-strangers-'))
const saveFolder = join(folder, 'Videos')
mkdirSync(saveFolder)

/** The device of a friend, which the first test pairs. */
const friend = deviceThere()
/** It says a word and hears that it is known. Somebody else may still be in the way for a moment. */
async function letsFriendIn() {
  let reply
  const isIn = async () => {
    reply = await friend.call('hello', hello(true)).catch(() => undefined)
    return reply !== undefined
  }
  await until(isIn, 'the paired device gets in', 40)
  check(reply.isPaired, 'The phone does not know the paired device any more')
}
const HELLO = JSON.stringify(hello())
const ALL_OVER = { silent: true, noTls: true, silentInside: true, headers: true, body: true }
const post = (body, ...headers) =>
  [`POST /call/hello HTTP/1.1`, 'Host: x', ...headers, '', body].join('\r\n')
/** A whole answer to the first word. */
const REPLY = /\r\n\r\n\{.*\}$/
const answers = (text) => text.match(/HTTP\/1\.1 \d+/g) ?? []

test('sends and gets a video with another device that it met just now', async () => {
  await startApp()
  await openDoor()
  const file = join(folder, 'Kites from a friend.mp4')
  writeFileSync(file, randomBytes(3_000_000))
  const { options, id } = deviceWith({
    ...{ file, saveFolder, name: 'Friend', kind: 'pc', changed: () => {} },
  })
  const there = new CallingSide(options, friend.line)
  // The friend reads the code. Its address would lead to the network of the emulator, and this one leads over the cable.
  const { host, port, pin } = place()
  await there.open({ ids: [id], address: `https://grabmux.app/connect#192.168.0.1/${port}/${pin}` })
  check(
    host === '127.0.0.1' && there.state.step === 'connect',
    `The friend is at ${there.state.step}`,
  )
  there.answer(true)
  await reaches('compare')
  await until(() => there.state.step === 'compare', 'the friend compares', 20)
  same(there.state.digits, now().digits, 'The digits of the friend')
  await order('yes')
  there.answer(true)
  await reaches('ask')
  await order('yes')
  await until(() => there.state.step === 'ask', 'the friend is asked', 20)
  there.answer(true)
  await until(() => ['done', 'failed'].includes(there.state.step), 'the friend is done', 60)
  same([there.state.problem, there.state.sent, there.state.received], [null, 1, 1], 'The friend')
  await reaches('done')
  same([now().sent, now().received], [1, 1], 'The phone')
  const [name] = readdirSync(saveFolder).filter((one) => /\.\w+$/.test(one))
  const [mine, theirs] = [readFileSync(join(saveFolder, name)), readFileSync(file)]
  const sumOf = (one) => shell(`sha256sum '/sdcard/Download/Grabmux/${one}'`).split(/\s+/)[0]
  const sha = (data) => createHash('sha256').update(data).digest('hex')
  same(sumOf(name), sha(mine), 'The video of the phone')
  same(sumOf('Kites from a friend.mp4'), sha(theirs), 'The video of the friend')
})

test('listens only in the home network, and answers there', async () => {
  await openDoor()
  const { hosts, port } = shown()
  const at = () =>
    listening()
      .filter((one) => one.port === port)
      .map(({ host }) => host)
  // The last one is for these tests only.
  same(at().sort(), [...hosts, '127.0.0.1'].sort(), 'The addresses')
  await order('self')
  same(now().self.isPaired, false, 'What the phone answers itself')
  await letsFriendIn()
})

test('answers nobody without a certificate, without TLS 1.3 or without encryption', async () => {
  await openDoor()
  const { identity } = deviceThere()
  const speak = (socket) => socket.write(post(HELLO, `Content-Length: ${HELLO.length}`))
  const [good, bare, old, plain] = await Promise.all([
    knock(speak, { identity, enough: REPLY }),
    knock(speak),
    knock(speak, { identity, maxVersion: 'TLSv1.2' }),
    knockPlainly(speak),
  ])
  same(answers(good.text), ['HTTP/1.1 200'], 'With a certificate and TLS 1.3')
  same([bare.text, bare.isOver], ['', true], 'Without a certificate')
  same([old.text, old.isOver], ['', true], 'With TLS 1.2')
  same([answers(plain.text), plain.isOver], [[], true], 'Without encryption')
  await letsFriendIn()
})

test('answers a device that is not paired with nothing but the question', async () => {
  await openDoor()
  const { call, statusOf, status, line } = deviceThere()
  same(await statusOf('offer', { items: [] }), 403, 'Before any word')
  // It says that it is paired.
  same((await call('hello', hello(true))).isPaired, false, 'Whether it is paired')
  const what = { item: 0, file: 0 }
  const calls = [
    ...[
      ['offer', { items: [] }],
      ['wanted', {}],
      ['have', what],
      ['sum', what],
    ],
    ...[
      ['finish', { item: 0, sums: [] }],
      ['saved', { item: 0 }],
    ],
  ]
  for (const [name, input] of calls) same(await statusOf(name, input), 403, name)
  const piece = { file: join(folder, 'stolen'), from: 0, total: 2_000_000, moved: () => {} }
  same(await status(line.get(place(), '0/0', piece)), 403, 'Getting a file')
  writeFileSync(piece.file, 'mine')
  same(await status(line.put(place(), '0/0', { ...piece, total: 4 })), 403, 'Sending a file')
  same(await statusOf('hello', { ...hello(), name: 'x'.repeat(100_000) }), 413, 'A long name')
  same(await statusOf('hello', '{'), 400, 'No JSON')
  same(await statusOf('constructor', {}), 404, 'An unknown call')
  same(now().step, 'code', 'What the phone shows')
  await letsFriendIn()
})

test('takes only the number that was promised, and only once', async () => {
  await openDoor()
  const { call, statusOf } = deviceThere()
  await call('hello', hello())
  const [promised, other] = ['1'.repeat(64), '2'.repeat(64)]
  await call('pair-begin', { promise: await promiseOf(promised) })
  same(await statusOf('pair-open', { number: other }), 403, 'Another number')
  same(await statusOf('pair-open', { number: promised }), 403, 'The right one after that')
  await letsFriendIn()
})

test('gives nobody more than three tries', async () => {
  await openDoor()
  const { call, statusOf } = deviceThere()
  await call('hello', hello())
  for (let tries = 0; tries < 3; tries++) {
    const number = String(tries).repeat(64)
    await call('pair-begin', { promise: await promiseOf(number) })
    await call('pair-open', { number })
    same(await call('pair-answer', { yes: true }), { state: 'waiting' }, 'What it hears')
  }
  await reaches('compare')
  same(await statusOf('pair-begin', { promise: 'a'.repeat(64) }), 403, 'The fourth try')
  await reaches('failed')
  same(await deviceThere().statusOf('hello', hello()), 403, 'With another certificate')
  await openDoor()
  await letsFriendIn()
})

test('lets no second device in between, also with the session of an earlier connection', async () => {
  await openDoor()
  const stranger = deviceThere()
  const text = JSON.stringify(hello(true))
  const ask = ({ identity }, session) => {
    const kept = {}
    const options = { identity, session, enough: REPLY, hear: (one) => (kept.session = one) }
    return knock((socket) => {
      kept.isReused = socket.isSessionReused()
      socket.write(post(text, `Content-Length: ${text.length}`))
    }, options).then((reply) => ({ ...kept, ...reply }))
  }
  const first = await ask(stranger)
  const again = await ask(stranger, first.session)
  console.log(`     The phone went on with a session: ${again.isReused}`)
  for (const reply of [first, again]) check(/"isPaired":false/.test(reply.text), reply.text)
  const known = await ask(friend)
  for (const reply of [known, await ask(friend, known.session)]) {
    check(/"isPaired":true/.test(reply.text), reply.text)
  }
  same(await stranger.statusOf('hello', hello()), 409, 'A stranger beside the paired device')
  same(await stranger.statusOf('sum', { item: 0, file: 0 }), 403, 'What it asks')
  await letsFriendIn()
})

test('refuses what is no request of Grabmux, and never reads a part of it as the next one', async () => {
  await openDoor()
  const { identity } = deviceThere()
  const { length } = HELLO
  const right = `Content-Length: ${length}`
  const other = (first) => post(HELLO, right).replace('POST /call/hello HTTP/1.1', first)
  const wrong = {
    'long headers': post(HELLO, `A: ${'x'.repeat(5000)}`, right),
    'headers without an end': `POST /call/hello HTTP/1.1\r\n${'A: b\r\n'.repeat(2000)}`,
    'two lengths': post(HELLO, right, 'Content-Length: 5'),
    'the same length twice': post(HELLO, right, right),
    'pieces of any length': post(`5\r\n${HELLO}\r\n0\r\n\r\n`, 'Transfer-Encoding: chunked'),
    'both of them': post(HELLO, right, 'Transfer-Encoding: chunked'),
    'no length': post(HELLO),
    'a length with a sign': post(HELLO, `Content-Length: +${length}`),
    'a negative length': post(HELLO, 'Content-Length: -1'),
    'a length of letters': post(HELLO, 'Content-Length: 0x10'),
    'an endless length': post(HELLO, `Content-Length: ${'9'.repeat(30)}`),
    'a space before the colon': post(HELLO, `Content-Length : ${length}`),
    'a line that goes on': post(HELLO, right, ' and: more'),
    'half of an end': post(HELLO, `A: b\nContent-Length: 5`, right),
    'another method': other('DELETE /call/hello HTTP/1.1'),
    'an older HTTP': other('POST /call/hello HTTP/1.0'),
    'a whole address': other('GET https://example.com/ HTTP/1.1'),
    'only letters': 'x'.repeat(100) + '\r\n\r\n',
    'no letters': randomBytes(200).toString('latin1') + '\r\n\r\n',
  }
  // A second request behind it must never be answered.
  const next = post(HELLO, right)
  for (const [what, text] of Object.entries(wrong)) {
    const reply = await knock((socket) => socket.write(text + next, 'latin1'), { identity })
    same([answers(reply.text), reply.isOver], [['HTTP/1.1 400'], true], what)
  }
  const long = post(HELLO, 'Content-Length: 5000000000')
  const { text } = await knock((socket) => socket.write(long), { identity })
  same(answers(text), ['HTTP/1.1 413'], 'A length that nobody would send')
  const more = await knock((socket) => socket.write(`${next}and more\r\n\r\n`), { identity })
  same(answers(more.text), ['HTTP/1.1 200', 'HTTP/1.1 400'], 'More than was said')
  const less = await knock(
    (socket) => socket.end(post(HELLO.slice(0, 5), `Content-Length: ${length}`)),
    { identity },
  )
  check(!answers(less.text).includes('HTTP/1.1 200'), `Less than was said: ${less.text}`)
  await letsFriendIn()
})

test('sends away who is slow', async () => {
  await openDoor()
  const { identity } = deviceThere()
  /** One letter after the other, each soon enough after the one before. */
  const slowly =
    (text, whole = '') =>
    (socket) => {
      socket.write(whole)
      let sent = 0
      const timer = setInterval(() => {
        if (socket.destroyed || !socket.writable) clearInterval(timer)
        else socket.write(text[sent++ % text.length])
      }, 500)
      socket.on('close', () => clearInterval(timer))
    }
  const slow = await Promise.all([
    knockPlainly(() => {}, 20_000),
    knockPlainly(slowly('\x16\x03\x01\x02\x00\x01'), 20_000),
    knock(() => {}, { identity, ms: 20_000 }),
    knock(slowly(post(HELLO)), { identity, ms: 20_000 }),
    knock(slowly('x', post('', 'Content-Length: 1000')), { identity, ms: 20_000 }),
  ])
  const [silent, noTls, silentInside, headers, body] = slow.map(({ isOver }) => isOver)
  same({ silent, noTls, silentInside, headers, body }, ALL_OVER, 'Whether the phone has ended it')
  await letsFriendIn()
})

test('takes no byte before the user has said yes, and never more than was announced', async () => {
  await openDoor()
  await letsFriendIn()
  const { identity, line, status, call } = friend
  const file = join(folder, 'large')
  writeFileSync(file, randomBytes(1_000_000))
  const put = (path, total, from = 0) =>
    status(line.put(place(), path, { file, from, total, moved: () => {} }))
  const have = async () => (await call('have', { item: 0, file: 0 })).bytes
  await call('offer', { items: [video('Large.mp4', 1000)] })
  await reaches('ask')
  same(await put('0/0', 1_000_000), 403, 'Before the yes')
  await order('yes')
  await until(async () => (await call('wanted', {})).state === 'yes', 'the yes arrives', 20)
  // The phone answers before everything has left this computer, which can end the connection first.
  check([413, null].includes(await put('0/0', 1_000_000)), 'It took a larger file')
  same(await put('0/1', 1_000_000), 404, 'A file that was not announced')
  same(await have(), 0, 'What the phone has')
  const first = 'PUT /file/0/0?from=0 HTTP/1.1\r\nHost: x\r\nContent-Length: 1000\r\n\r\n'
  const { text } = await knock((socket) => socket.write(first + 'x'.repeat(9000)), { identity })
  same(answers(text), ['HTTP/1.1 200', 'HTTP/1.1 400'], 'More than the length')
  same(await have(), 1000, 'What the phone has after that')
  const { problem } = await call('finish', { item: 0, sums: ['c'.repeat(64)] })
  check(problem?.includes('damaged'), `A wrong checksum: ${problem}`)
  same(await have(), 0, 'What stays of the wrong file')
  same(now().received, 0, 'The saved videos')
})

test('waits half a minute for a file that stands still, and then takes the rest', async () => {
  await openDoor()
  await letsFriendIn()
  const { identity, line, status, call } = friend
  const file = join(folder, 'broken off')
  writeFileSync(file, 'x'.repeat(1000))
  await call('offer', { items: [video('Broken off.mp4', 1000)] })
  await reaches('ask')
  await order('yes')
  const first = 'PUT /file/0/0?from=0 HTTP/1.1\r\nHost: x\r\nContent-Length: 1000\r\n\r\n'
  const still = await knock((socket) => socket.write(`${first}${'x'.repeat(10)}`), {
    ...{ identity, ms: 60_000 },
  })
  check(still.isOver && still.ms > 25_000, `It ended after ${still.ms} ms: ${still.isOver}`)
  same(await call('have', { item: 0, file: 0 }), { bytes: 10 }, 'What has arrived')
  const rest = { file, from: 10, total: 1000, moved: () => {} }
  same(await status(line.put(place(), '0/0', rest)), 200, 'The rest')
  same(await call('have', { item: 0, file: 0 }), { bytes: 1000 }, 'The whole file')
})

test('refuses harmful names and everything that is no video, sound or picture', async () => {
  await openDoor()
  await letsFriendIn()
  const names = [
    ...['../../x.mp4', '..\\x.mp4', 'C:\\x.mp4', '/x.mp4', 'x.mp4:y.mp4', '..', '.mp4/..'],
    ...['/data/data/app.grabmux.dev/files/grabmux.db', 'content://media/1.mp4', 'x.apk'],
    ...['x.mp4.lnk', 'x', 'x\u0000.mp4', `${'x'.repeat(300)}.mp4`],
  ]
  for (const name of names) {
    same(await friend.statusOf('offer', { items: [video(name, 5)] }), 400, JSON.stringify(name))
  }
  await letsFriendIn()
})

test('keeps only a few connections of one device', async () => {
  await openDoor()
  same(await keptOf(20, LIMITS.ofOne), LIMITS.ofOne, 'How many of twenty')
  await letsFriendIn()
})

test('still answers after a thousand connections', async () => {
  await openDoor()
  await crowd(1000)
  await letsFriendIn()
})

const isShut = () => !isOpen(shown().port)

test('listens nowhere after the user has closed it', async () => {
  await openDoor()
  check(!isShut(), 'It does not listen at all')
  await order('close')
  await until(isShut, 'nothing listens any more', 20)
  same(await friend.statusOf('hello', hello(true)), null, 'The answer to the paired device')
})

for (const [what, leave] of [
  ['behind another app', 'KEYCODE_HOME'],
  ['with a dark screen', 'KEYCODE_SLEEP'],
]) {
  test(`listens nowhere ${what} while it only shows the code, and again after that`, async () => {
    await openDoor()
    shell(`input keyevent ${leave}`)
    try {
      await until(isShut, 'nothing listens any more', 20)
      same(await friend.statusOf('hello', hello(true)), null, 'The answer to the paired device')
    } finally {
      // A dark screen would let every test after this one fail too.
      shell('input keyevent KEYCODE_WAKEUP')
      shell('wm dismiss-keyguard')
    }
    await order('look')
    await until(() => !isShut(), 'it listens again', 30)
    await reaches('code')
    await letsFriendIn()
  })
}

test('stays there for the paired device while the user is in another app', async () => {
  await openDoor()
  await letsFriendIn()
  await friend.call('offer', { items: [video('Later.mp4', 5)] })
  await reaches('ask')
  shell('input keyevent KEYCODE_HOME')
  await sleep(6000)
  check(!isShut(), 'It has closed')
  same(await friend.call('wanted', {}), { state: 'waiting' }, 'The answer')
  await order('close')
  await until(isShut, 'nothing listens any more', 20)
})

/** The service that keeps the phone at work for the paired device. */
const serves = () =>
  /isForeground=true/.test(shell(`dumpsys activity services ${APP}/app.grabmux.engine.SendService`))

test('takes a file with a dark screen, and works behind other apps only for the paired device', async () => {
  await openDoor()
  check(!serves(), 'It works already while it only shows the code')
  await letsFriendIn()
  const { line, status, call } = friend
  const file = join(folder, 'dark')
  const data = randomBytes(3_000_000)
  writeFileSync(file, data)
  await call('offer', { items: [video('Dark.mp4', data.length)] })
  await reaches('ask')
  await until(serves, 'the service runs', 20)
  await order('yes')
  await until(async () => (await call('wanted', {})).state === 'yes', 'the yes arrives', 20)
  shell('input keyevent KEYCODE_SLEEP')
  try {
    await sleep(15_000)
    const whole = { file, from: 0, total: data.length, moved: () => {} }
    same(await status(line.put(place(), '0/0', whole)), 200, 'The file')
    const sum = createHash('sha256').update(data).digest('hex')
    same(await call('finish', { item: 0, sums: [sum] }), { problem: null }, 'The end of it')
    check(serves(), 'The service has ended too early')
  } finally {
    shell('input keyevent KEYCODE_WAKEUP')
    shell('wm dismiss-keyguard')
  }
  await order('close')
  await until(() => !serves(), 'the service ends', 20)
})

test('listens no longer for a paired device that has gone while the user is in another app', async () => {
  await openDoor()
  await letsFriendIn()
  await friend.call('offer', { items: [video('Never.mp4', 5)] })
  await reaches('ask')
  shell('input keyevent KEYCODE_HOME')
  const start = Date.now()
  // The timers of the app stand still there, and nobody asks anything any more.
  await until(isShut, 'nothing listens any more', 130)
  check(Date.now() - start > 80_000, `It has closed after ${Date.now() - start} ms already`)
  await order('look')
  await reaches('failed')
  check(now().problem === PROBLEMS.gone, `The phone says ${now().problem}`)
})

/** One of the sentences that the user reads if there is no direct link. */
const isReason = (text) => Object.values(NO_LINK).includes(text)

test('makes and joins no direct link without the permission, and goes on in the Wi-Fi', async () => {
  await openDoor()
  // An emulator can also have no such part at all.
  const refused = [api >= 33 ? NO_LINK.refused : NO_LINK.refusedBefore, NO_LINK.missing]
  const { isDirect, note } = now()
  check(!isDirect && refused.includes(note), `It says ${note}, and has a network: ${isDirect}`)
  await order('join')
  check(refused.includes(now().why), `Joining says ${now().why}`)
  await letsFriendIn()
})

// Whether a link works can only be seen on two real phones. This shows that the app says something and goes on.
test('goes on whatever Android answers with the permission', async () => {
  const wanted =
    api >= 33 ? ['NEARBY_WIFI_DEVICES'] : ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION']
  for (const one of wanted) shell(`pm grant ${APP} android.permission.${one}`)
  await openDoor()
  const { isDirect, note } = now()
  check(isDirect || isReason(note), `It has no network and says ${note}`)
  await letsFriendIn()
  await order('join')
  check(isReason(now().why), `Joining says ${now().why}`)
  console.log(`     The emulator says: ${isDirect ? 'a network' : note} / ${now().why}`)
  await order('close')
  await until(isShut, 'nothing listens any more', 20)
})

// The app is a new one after it and knows nobody, so it comes last.
test('leaves nothing behind when the app ends in the middle of a file', async () => {
  await openDoor()
  await letsFriendIn()
  await friend.call('offer', { items: [video('Broken off.mp4', 1000)] })
  await reaches('ask')
  await order('yes')
  await until(async () => (await friend.call('wanted', {})).state === 'yes', 'the yes', 20)
  const files = () => shell(`ls -A /sdcard/Android/data/${APP}/files`)
  const first = 'PUT /file/0/0?from=0 HTTP/1.1\r\nHost: x\r\nContent-Length: 1000\r\n\r\n'
  const { identity } = friend
  const half = knock((socket) => socket.write(`${first}${'x'.repeat(500)}`), { identity })
  const isHalf = async () => (await friend.call('have', { item: 0, file: 0 })).bytes === 500
  await until(isHalf, 'the first half has arrived', 20)
  check(files().includes('.grabmux-received'), `The phone has only ${files()}`)
  shell(`am force-stop ${APP}`)
  await until(isShut, 'nothing listens any more', 20)
  check((await half).isOver, 'The connection is still there')
  await startApp()
  check(isShut(), 'It listens again by itself')
  await until(() => !files().includes('.grabmux-received'), 'the half file is gone', 20)
})

await runTests('strangers')
