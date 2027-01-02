// The phone that shows the code, for two-phones.mjs. It runs in a process of its own, because every helper calls the
// one phone that ANDROID_SERIAL names. It reads what to do from its input, one line each, and answers in one line.
import { createInterface } from 'node:readline'
import { now, openDoor, order, startApp } from './door.mjs'
import { listAgain } from './listed.mjs'
import { clearLog, saved, shell } from './phone.mjs'

const fileOf = (name) => `/sdcard/Download/Grabmux/${name}`

const work = {
  /** Starts the app with one saved video, and says what its file is called. */
  async start() {
    shell('rm -rf /sdcard/Download/Grabmux')
    await clearLog()
    await startApp()
    return saved()[0]
  },
  /** Shows a new code, and says where the phone is. */
  async open() {
    const { port, pin } = await openDoor()
    return { port, pin }
  },
  order,
  now: async () => now(),
  saved: async () => saved(),
  sumOf: async (name) =>
    shell(`sha256sum '${fileOf(name)}'`)
      .trim()
      .split(/\s+/)[0],
  /** Makes the file of its video as large as that. The rest is empty. */
  async resize(name, bytes) {
    shell(`truncate -s ${bytes} '${fileOf(name)}'`)
    await listAgain(name)
  },
}

for await (const line of createInterface({ input: process.stdin })) {
  const { number, name, values } = JSON.parse(line)
  const reply = await work[name](...values).then(
    (value) => ({ number, value }),
    ({ message }) => ({ number, trouble: message }),
  )
  console.log(JSON.stringify(reply))
}
