// Sending between two virtual phones on one computer, see two-phones.sh. The first one shows the code. It has no
// screens for that yet (step 6 of GM-523), so first-phone.mjs moves it. The second one reads the code, and is used
// here as a person does.
//
// This proves the door of a phone, the calls, the files and how both go on after a break. The second phone comes to
// the first one over this computer: "adb forward" leads to the door, and 10.0.2.2 is this computer for a virtual
// phone. So it proves nothing about the network that a phone makes, about joining it, or about finding its own
// addresses in a Wi-Fi. Only two real phones can show that.
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { listAgain } from './listed.mjs'
import {
  APP,
  check,
  find,
  goHome,
  picture,
  restart,
  runTests,
  saved,
  shell,
  test,
  touch,
  touchBelow,
  touchInMenu,
  until,
  waitFor,
} from './phone.mjs'

const LARGE = 700 * 1024 * 1024

const program = spawn('node', [join(import.meta.dirname, 'first-phone.mjs')], {
  env: { ...process.env, ANDROID_SERIAL: process.env.FIRST_PHONE },
  stdio: ['pipe', 'pipe', 'inherit'],
})
const waiting = new Map()
createInterface({ input: program.stdout }).on('line', (line) => {
  const { number, value, trouble } = JSON.parse(line)
  const { done, fail } = waiting.get(number)
  waiting.delete(number)
  if (trouble === undefined) done(value)
  else fail(new Error(`The first phone: ${trouble}`))
})
program.on('exit', () => {
  for (const { fail } of waiting.values()) fail(new Error('The first phone has ended'))
})
let asked = 0
/** Lets the first phone do something. */
const first = (name, ...values) =>
  new Promise((done, fail) => {
    waiting.set(++asked, { done, fail })
    program.stdin.write(`${JSON.stringify({ number: asked, name, values })}\n`)
  })
const reaches = (step) =>
  until(async () => (await first('now')).step === step, `the first phone says ${step}`, 60)

const sumHere = (name) =>
  shell(`sha256sum '/sdcard/Download/Grabmux/${name}'`).trim().split(/\s+/)[0]
/** What has arrived of a file that is not complete. */
const hasHalf = () => shell(`ls -A /sdcard/Android/data/${APP}/files`).includes('.grabmux-received')

/** What the camera of the second phone does with the code. */
const readCode = ({ port, pin }) =>
  shell(
    `am start -W -n ${APP}/.MainActivity -a android.intent.action.VIEW -d 'grabmux://connect/10.0.2.2/${port}/${pin}'`,
  )
/** Opens sending on the second phone without a video. */
async function onlyReceive() {
  await goHome()
  await touchBelow('More: All saved videos')
  await touch('Send to PC')
  await touchBelow('Only receive')
  await waitFor(/^2\. Point the camera/)
}
/** Both are paired. The second phone says yes to the large video of the first one, and it begins to come. */
async function beginLarge() {
  await onlyReceive()
  readCode(await first('open'))
  await waitFor(/wants to send you 1 video$/, 60)
  await touchBelow('Save 1 video')
  await waitFor(/^Receiving, /, 60)
}

let video = ''

test('lets nobody in with the fingerprint of another phone', async () => {
  video = await first('start')
  const { port, pin } = await first('open')
  await restart()
  readCode({ port, pin: pin.replace(/^./, (letter) => (letter === '0' ? '1' : '0')) })
  await waitFor('Connect to this device?')
  await touch('Connect')
  await waitFor(/^The other device does not answer\./, 90)
  const { step } = await first('now')
  check(step === 'code', `The first phone says ${step}`)
})

test('does not pair two phones after a No', async () => {
  const code = await first('open')
  await restart()
  readCode(code)
  await waitFor('Connect to this device?')
  await touch('Connect')
  await waitFor(/show the same number\?$/, 60)
  await reaches('compare')
  await first('order', 'no')
  await waitFor('The devices were not paired.')
  picture('two-phones-no')
})

test('sends a video in each direction at once', async () => {
  const code = await first('open')
  await restart()
  const [mine] = saved()
  // Both have saved the same clip.
  shell(`head -c 1000 /dev/urandom >> '/sdcard/Download/Grabmux/${mine}'`)
  await listAgain(mine)
  const sums = [sumHere(mine), await first('sumOf', video)]
  check(sums[0] !== sums[1], 'Both videos are the same')
  await touchInMenu(/^More: Local: /, 'Send to PC')
  await touchBelow('Send 1 video')
  await waitFor(/^2\. Point the camera/)
  readCode(code)
  // The first phone does not know this one after the No.
  await waitFor('Connect to this device?')
  await touch('Connect')
  await waitFor(/show the same number\?$/, 60)
  await reaches('compare')
  const { digits } = await first('now')
  check(find(digits), `The second phone does not show ${digits}`)
  picture('two-phones-compare')
  await first('order', 'yes')
  await touch('Yes, the same')
  await reaches('ask')
  await waitFor(/wants to send you 1 video$/)
  picture('two-phones-ask')
  await first('order', 'yes')
  await touchBelow('Save 1 video')
  await waitFor('1 video sent. 1 video received, now under Saved.', 90)
  picture('two-phones-done')
  await reaches('done')
  const { sent, received } = await first('now')
  check(sent === 1 && received === 1, `The first phone: ${sent} sent, ${received} received`)
  check(saved().map(sumHere).includes(sums[1]), 'The video of the first phone is not here')
  const there = await Promise.all((await first('saved')).map((name) => first('sumOf', name)))
  check(there.includes(sums[0]), 'The video of the second phone is not there')
})

test('goes on with a large video after a break', async () => {
  await first('resize', video, LARGE)
  await beginLarge()
  shell('svc wifi disable; svc data disable')
  try {
    await waitFor(/^The connection was lost\. Grabmux tries again/, 60)
    picture('two-phones-lost')
  } finally {
    shell('svc wifi enable; svc data enable')
  }
  await waitFor('1 video received, now under Saved.', 400)
  const sum = await first('sumOf', video)
  const same = saved().find((name) => sumHere(name) === sum)
  check(same, 'The video arrived with a mistake')
  // Its room is needed again.
  shell(`rm -f '/sdcard/Download/Grabmux/${same}'`)
})

test('leaves nothing behind when the first phone closes it in the middle', async () => {
  await beginLarge()
  await first('order', 'close')
  await waitFor(/^The connection was lost\. Open sending on both devices again\./, 150)
  picture('two-phones-closed')
  await touchBelow('Close')
  await until(() => !hasHalf(), 'the half file is gone', 20)
})

test('leaves nothing behind when the second phone stops it in the middle', async () => {
  await beginLarge()
  await touchBelow('Stop')
  await reaches('failed')
  await until(() => !hasHalf(), 'the half file is gone', 20)
})

test('says before it begins that the phone is full', async () => {
  const filler = '/data/local/tmp/grabmux-filler'
  const free = Number(/\s(\d+)\s+\d+%/.exec(shell('df -k /data'))?.[1])
  shell(`fallocate -l ${free * 1024 - LARGE} ${filler}`)
  try {
    await onlyReceive()
    readCode(await first('open'))
    await waitFor(/^Not enough space: this needs about /, 60)
    picture('two-phones-full')
    check(!hasHalf(), 'Something has come')
  } finally {
    shell(`rm -f ${filler}`)
  }
})

try {
  await runTests('two-phones')
} finally {
  program.kill()
}
