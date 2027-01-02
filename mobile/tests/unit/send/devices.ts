import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { SEND_EVENT, type SendState } from '@shared/api'
import { DeviceStore } from '@shared/backend/database/devices'
import { HistoryStore } from '@shared/backend/database/history'
import { PictureStore } from '@shared/backend/database/pictures'
import { SettingsStore } from '@shared/backend/database/settings'
import { TextStore } from '@shared/backend/database/texts'
import { CallingSide } from '@shared/backend/send/calling-side'
import type { Line } from '@shared/backend/send/line'
import { Events } from '@/backend/events'
import { openDatabase, textsIn } from '@/backend/open-database'
import { createPhoneSending } from '@/backend/send/phone-sending'
import { DOWNLOADS } from '@/platform/saving'
import { lineOf } from '../../native/door'
import engine, { phone } from '../../native/engine'
import native from '../../native/sending'

export const OTHER = 'e'.repeat(64)

/** What a phone has saved. Each has a database of its own. */
async function deviceOf(name: string) {
  const database = openDatabase(`${name}.db`, engine.folders().files)
  const history = new HistoryStore(database)
  const settings = new SettingsStore(database, DOWNLOADS)
  const pictures = new PictureStore(database, () => Promise.resolve(null))
  const texts = new TextStore(textsIn(`${engine.folders().files}/texts-of-${name}.db`))
  const folder = join(phone.root, name)
  mkdirSync(folder, { recursive: true })
  const file = join(folder, 'clip')
  writeFileSync(file, `a video of ${name}`)
  const { uri, name: saved } = await engine.saveVideo(file, null, null, `${name}.mp4`)
  const video = {
    id: `${name}_00001`.padStart(11, 'x'),
    title: `Clip of ${name}`,
    durationSeconds: 5,
  }
  history.add(video, { kind: 'compatible' }, `${uri}#${saved}`)
  return { database, history, settings, pictures, texts, id: history.list()[0]!.id }
}

export const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))
export async function until(isTrue: () => unknown) {
  for (let tries = 0; !isTrue(); tries++) {
    if (tries > 500) throw new Error('It did not happen')
    await wait(10)
  }
}

const opened: { close: () => Promise<void> }[] = []
// Otherwise a phone looks for the other one for a minute, also beside the next test.
afterEach(async () => {
  for (const side of opened.splice(0)) await side.close()
})

/** A phone with its real backend, and another one that can call it, also in another way. */
export async function start(name: string, way: Partial<Line> = {}) {
  const [mine, theirs] = [await deviceOf(name), await deviceOf(`${name}2`)]
  const events = new Events()
  const states: SendState[] = []
  events.listen(SEND_EVENT, (state) => void states.push(state as SendState))
  const here = createPhoneSending(mine, mine.database, events)
  const now = () => states.at(-1)!
  const there = new CallingSide(
    {
      ...theirs,
      ...{ devices: new DeviceStore(theirs.database), ownFolders: [], name: 'Other phone' },
      ...{ kind: 'phone', sumOf: native.sum },
      ...{ keepAwake: () => undefined, changed: () => undefined },
    },
    { ...lineOf(OTHER), ...way },
    () => wait(5),
  )
  opened.push(here, there)
  /** The other phone reads the code, and both users say that the digits are the same. */
  const pair = async (ids: number[]) => {
    await there.open({ ids, address: now().address! })
    there.answer(true)
    await until(() => now().step === 'compare' && there.state.step === 'compare')
    expect(now().digits).toBe(there.state.digits)
    here.answer(true)
    there.answer(true)
  }
  return { mine, theirs, here, there, now, states, pair }
}
