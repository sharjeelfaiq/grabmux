import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { SendState } from '@shared/api'
import { DeviceStore } from '@shared/backend/database/devices'
import { HistoryStore } from '@shared/backend/database/history'
import { PictureStore } from '@shared/backend/database/pictures'
import { SettingsStore } from '@shared/backend/database/settings'
import { TextStore } from '@shared/backend/database/texts'
import { BothSides } from '@shared/backend/send/both-sides'
import type { Door } from '@shared/backend/send/door'
import { CallingSide } from '@shared/backend/send/calling-side'
import type { Line } from '@shared/backend/send/line'
import { ListeningSide } from '@shared/backend/send/listening-side'
import type { SendOptions } from '@shared/backend/send/sending'
import { openDatabase, textsIn } from '../../../src/main/database/open-database'
import { sha256 } from '../../../src/main/engines/record'
import { newIdentity } from '../../../src/main/send/certificate'
import { openDoor } from '../../../src/main/send/door'
import { HERE, nodeLine } from './node-line'

/** A device with a save folder and lists of its own. Everything but a PC is a phone here. */
export function device(name: string) {
  const folder = mkdtempSync(join(tmpdir(), 'grabmux-send-'))
  const saveFolder = join(folder, 'Videos')
  mkdirSync(saveFolder)
  const database = openDatabase(':memory:')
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
    kind: name === 'PC' ? 'pc' : 'phone',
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
  /** Everything in its database, as it would be on the drive. */
  const stored = () => database.serialize().toString('latin1')
  return { options, stored, states, saveFolder, folder, save, identity: newIdentity() }
}
type Device = ReturnType<typeof device>

export const pcOf = (pc: Device, port?: number, patienceMs?: number) =>
  new ListeningSide(pc.options, (side) =>
    openDoor(side, {
      identity: () => Promise.resolve(pc.identity),
      test: { host: HERE, ...(port !== undefined && { port }), ...(patienceMs && { patienceMs }) },
    }),
  )

const shortly = () => new Promise<void>((done) => setTimeout(done, 5))

export const phoneOf = (phone: Device, hooks?: { cutAfter?: number }) =>
  new CallingSide(phone.options, nodeLine(phone.identity, hooks), shortly)

/** A phone as it is, with both sides. The door can be another one, like one that takes long, and so can the line. */
export function bothOf(
  phone: Device,
  change = (open: Promise<Door>) => open,
  line: Partial<Line> = {},
) {
  const listening = new ListeningSide(phone.options, (side) => {
    const identity = () => Promise.resolve(phone.identity)
    return change(openDoor(side, { identity, test: { host: HERE } }))
  })
  const calling = new CallingSide(phone.options, { ...nodeLine(phone.identity), ...line }, shortly)
  return new BothSides(calling, listening)
}

export async function until(isTrue: () => unknown): Promise<void> {
  for (let tries = 0; !isTrue(); tries++) {
    if (tries > 1000) throw new Error('It did not happen')
    await new Promise((done) => setTimeout(done, 10))
  }
}

/** The camera reads the code. The user says yes if the phone does not know the PC yet. */
export async function readCode(phone: CallingSide, address: string, ids: number[] = []) {
  const { step } = await phone.open({ ids, address })
  if (step === 'connect') phone.answer(true)
}

/** Both users compare the digits and say yes. */
export async function pair(pc: ListeningSide, phone: CallingSide): Promise<void> {
  await until(() => pc.state.step === 'compare' && phone.state.step === 'compare')
  pc.answer(true)
  phone.answer(true)
  await until(() => pc.state.step !== 'compare' && phone.state.step !== 'compare')
}

export const sha = (content: Buffer) => createHash('sha256').update(content).digest('hex')
