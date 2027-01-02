import { LIMITS } from '@shared/backend/send/door-answers'
import engine from '../../modules/grabmux-engine'
import native from '../../modules/grabmux-engine/sending'
import { same, test } from './harness'

const HERE = '127.0.0.1'
const HALF = 1_000_000

// The phone sends a file to itself. Then both files get other bytes on the disk, which shows whether a sum was only remembered.
test('knows the checksum of a file that has just moved without reading it again', async () => {
  const folder = `${engine.folders().work}/sums`
  await engine.makeFolder(folder)
  const [mine, theirs] = [`${folder}/mine`, `${folder}/theirs`]
  const pin = await native.me()
  const port = await native.listen([HERE], 0, LIMITS)
  const listener = native.addListener('onAsked', ({ id, url, length }) => {
    const from = Number(url.split('=')[1])
    native
      .takeFile(id, theirs, from, from + length)
      .then(() => native.reply(id, 200, ''))
      .catch(() => native.cutAsked(id))
  })
  const put = (from: number, total: number) => native.put(HERE, port, pin, '0/0', mine, from, total)
  try {
    // In two pieces, as after a break.
    await engine.writeText(mine, 'a'.repeat(HALF), false)
    await put(0, HALF)
    await engine.writeText(mine, 'b'.repeat(HALF), true)
    await put(HALF, 2 * HALF)
    const moved = await engine.sha256(theirs)
    same(await engine.sha256(mine), moved, 'What was sent')
    for (const file of [mine, theirs]) {
      await engine.writeText(file, 'c'.repeat(2 * HALF), false)
      same(await native.sum(file), moved, 'The sum of what moved')
      same(await native.sum(file), await engine.sha256(file), 'The sum after that')
    }
    // Another size says that it is another file now.
    await put(0, 2 * HALF).catch(() => undefined)
    await engine.writeText(mine, 'd', true)
    same(await native.sum(mine), await engine.sha256(mine), 'The sum of a longer file')
  } finally {
    listener.remove()
    await native.stopListening()
    await native.stop()
    await engine.remove(folder)
  }
})
