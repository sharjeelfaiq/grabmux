import engine from '../../modules/grabmux-engine'
import { check, same, test } from './harness'

const MOST = 1024 * 1024

/** A text in Downloads, where another app would share it from. */
async function saveText(name: string, text: string) {
  const source = `${engine.folders().work}/${name}`
  await engine.writeText(source, text, false)
  const { uri } = await engine.saveVideo(source, null, null, name, 'text/plain')
  await engine.remove(source)
  return uri
}
const problemOf = (work: Promise<unknown>) =>
  work.then(
    () => 'none',
    (error: Error) => error.message,
  )

test('reads a text file that another app shares, and nothing of its own', async () => {
  const text = '# Kites, größer\nhttps://youtu.be/kites_00001\n'
  const uri = await saveText('Birds of prey.txt', text)
  same(await engine.readShared(uri, MOST), { name: 'Birds of prey.txt', text }, 'The file')
  const tooLarge = await problemOf(engine.readShared(uri, 10))
  check(/too large/i.test(tooLarge), tooLarge)
  const own = `file://${engine.folders().files}/grabmux.db`
  const refused = await problemOf(engine.readShared(own, MOST))
  check(/Only files of other apps/.test(refused), refused)
  same(await engine.takeBack(uri), true, 'Deleting it')
})
