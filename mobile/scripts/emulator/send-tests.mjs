// Sending between this phone and a PC in the home network. The PC is pc.mjs, on the computer that runs the
// emulator, so everything that Sending.kt does goes over a real network connection.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  truncateSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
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
const folder = mkdtempSync(join(tmpdir(), 'grabmux-pc-'))
const sumHere = (file) => createHash('sha256').update(readFileSync(file)).digest('hex')
const sumThere = (name) =>
  shell(`sha256sum '/sdcard/Download/Grabmux/${name}'`).trim().split(/\s+/)[0]

/** A PC with an empty save folder, and one video to send. */
async function startPc(name, bytes) {
  const saveFolder = join(folder, name)
  mkdirSync(saveFolder)
  const file = join(folder, `${name}.mp4`)
  writeFileSync(file, `The video ${name}`)
  // The rest is empty, so that it takes no room here.
  if (bytes) truncateSync(file, bytes)
  const program = spawn('node', [join(import.meta.dirname, 'pc.mjs'), saveFolder, file], {
    stdio: ['pipe', 'pipe', 'inherit'],
  })
  const pc = { state: {}, file, saveFolder, end: () => program.kill() }
  createInterface({ input: program.stdout }).on('line', (line) => {
    pc.state = JSON.parse(line)
  })
  pc.say = (word) => program.stdin.write(`${word}\n`)
  pc.reaches = (step) => until(() => pc.state.step === step, `the PC says ${step}`, 40)
  await pc.reaches('ready')
  pc.say('open')
  await pc.reaches('code')
  return pc
}

/** What the camera of the phone does with the code. */
const readCode = async ({ state }) => {
  const [, code] = state.address.split('#')
  const [, port, pin] = code.split('/')
  shell(
    `am start -W -n ${APP}/.MainActivity -a android.intent.action.VIEW -d 'grabmux://connect/10.0.2.2/${port}/${pin}'`,
  )
  await waitFor('Connect to this PC?', 30)
  await touch('Connect')
}

test('sends a video to a PC that it met just now, and gets one from it', async () => {
  await restart()
  const pc = await startPc('Kites from the PC')
  try {
    const [mine] = saved()
    await touchInMenu(/^More: Local: /, 'Send')
    await touch('Send to PC')
    await touchBelow('Send 1 video')
    await waitFor(/^2\. Point the camera/)
    picture('send-code')
    await readCode(pc)
    await waitFor('Does Test PC show the same number?', 60)
    await pc.reaches('compare')
    check(find(pc.state.digits), `The phone does not show ${pc.state.digits}`)
    picture('send-compare')
    pc.say('yes')
    await touch('Yes, the same')
    await pc.reaches('ask')
    await waitFor('Test PC wants to send you 1 video')
    picture('send-ask')
    pc.say('yes')
    await touchBelow('Save 1 video')
    await waitFor('1 video sent. 1 video received, now under Saved.', 60)
    picture('send-done')
    await touchBelow('Close')
    await waitFor('Watch: Kites from the PC')

    const [received, ...others] = readdirSync(pc.saveFolder).filter((name) => /\.\w+$/.test(name))
    check(received === mine && others.length === 0, `On the PC: ${received}, ${others}`)
    check(sumHere(join(pc.saveFolder, received)) === sumThere(mine), 'The PC has another file')
    const same = sumThere('Kites from the PC.mp4') === sumHere(pc.file)
    check(same, 'The phone has another file')
  } finally {
    pc.end()
  }
})

test('goes on where it was when the connection comes back', async () => {
  await goHome()
  const pc = await startPc('A long film', LARGE)
  try {
    await touchBelow('More: All saved videos')
    await touch('Send to PC')
    await touchBelow('Only receive')
    await readCode(pc)
    await waitFor('Does Test PC show the same number?', 60)
    pc.say('yes')
    await touch('Yes, the same')
    await touchBelow('Save 1 video')
    await until(() => pc.state.moving?.bytes > 0, 'the film is moving', 30)
    shell('svc wifi disable; svc data disable')
    try {
      await waitFor(/^The connection was lost\. Grabmux tries again/, 60)
      picture('send-lost')
    } finally {
      shell('svc wifi enable; svc data enable')
    }
    await waitFor('1 video received, now under Saved.', 300)
    check(sumThere('A long film.mp4') === sumHere(pc.file), 'The film arrived with a mistake')
  } finally {
    pc.end()
  }
})

test('says when no PC answers', async () => {
  await restart()
  const pc = await startPc('Never sent')
  pc.end()
  await readCode(pc)
  await waitFor(/^The PC does not answer\./, 90)
  picture('send-nobody')
})

await runTests('sending')
