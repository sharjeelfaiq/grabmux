import { HistoryStore } from '@shared/backend/database/history'
import engine from '../../modules/grabmux-engine'
import { DATABASE_NAME } from '../../src/backend/start-backend'
import { openDatabase } from '../../src/database/open-database'

/** So many bytes are one second of the plainest sound there is. */
const RATE = 8000

/** The beginning of a WAV file with one channel of 8 bits. The rest of it can be anything, also silence. */
function wavHeader(seconds: number): string {
  const number = (value: number, bytes: number) =>
    Array.from({ length: bytes }, (_, i) => String.fromCharCode((value >> (8 * i)) & 255)).join('')
  const size = seconds * RATE
  const format = [number(1, 2), number(1, 2), number(RATE, 4), number(RATE, 4), number(1, 2)]
  const about = `fmt ${number(16, 4)}${format.join('')}${number(8, 2)}`
  return `RIFF${number(36 + size, 4)}WAVE${about}data${number(size, 4)}`
}

/** Puts two saved sounds into the list: one that soon ends, and a long one after it. */
export async function addTalks(): Promise<void> {
  const { files, work } = engine.folders()
  const history = new HistoryStore(openDatabase(DATABASE_NAME, files))
  const add = async (title: string, seconds: number) => {
    if (history.list().some((one) => one.title === title)) return
    const file = `${work}/${title}.wav`
    await engine.writeBytes(file, btoa(wavHeader(seconds)))
    await engine.cut(file, 44 + seconds * RATE)
    const saved = await engine.saveVideo(file, null, null, `${title}.wav`, 'audio/x-wav')
    await engine.remove(file)
    history.add(
      { id: `talk_00${String(seconds).padStart(4, '0')}`, title, durationSeconds: seconds },
      { kind: 'audio' },
      `${saved.uri}#${encodeURIComponent(saved.name)}`,
    )
  }
  await add('Long talk', 720)
  await add('Short note', 12)
}
