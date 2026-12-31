// A PC for the tests of sending: the real side of the Windows app, with its door and certificate, but
// without a window. It writes each state as a line of JSON, and does what it reads: "open", "yes" or "no".
//   node scripts/emulator/pc.mjs <save folder> <file to send>
import { createInterface } from 'node:readline'
import { deviceWith, load, newIdentity } from './app-code.mjs'

const { ListeningSide } = await load('shared/src/backend/send/listening-side.ts')
const { openDoor } = await load('desktop/src/main/send/door.ts')

const [saveFolder, file] = process.argv.slice(2)
const say = (what) => console.log(JSON.stringify(what))
const identity = newIdentity()
const { options, id } = deviceWith({
  ...{ file, saveFolder, name: 'Test PC', kind: 'pc', changed: say },
})
// The emulator reaches this computer at 10.0.2.2.
const pc = new ListeningSide(options, (side) =>
  openDoor(side, { identity: async () => identity, test: { host: '127.0.0.1' } }),
)

createInterface({ input: process.stdin }).on('line', async (line) => {
  if (line === 'open') say(await pc.open({ ids: [id] }))
  else pc.answer(line === 'yes')
})
say({ step: 'ready' })
