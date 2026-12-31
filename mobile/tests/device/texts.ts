import { TextStore, type KeptText } from '@shared/backend/database/texts'
import engine from '../../modules/grabmux-engine'
import { databaseFiles, textsIn } from '../../src/backend/open-database'
import { check, same, test } from './harness'

// The rest is tested in desktop/tests/unit/text/kept-texts.test.ts. This is SQLite as it is in the app.
const track = { id: 'ur', name: 'Urdu', isAutomatic: true }
const textOf = (...lines: string[]): KeptText => ({
  ...{ title: 'Kitchen', tracks: [track], track },
  paragraphs: lines.map((text, index) => ({
    ...{ seconds: index * 10, text },
    lines: [{ at: 0, seconds: index * 10 }],
  })),
})
/**
 * The paragraphs that may have these words, those that were added last first. So the one before them is there too,
 * because a sentence can go on in the next one.
 */
const secondsOf = (texts: TextStore, words: string) =>
  [...texts.find(words)].map(({ videoId, paragraph }) => `${videoId} ${paragraph.seconds}`)

test('keeps what is said in saved videos, and finds it again', async () => {
  const file = `${engine.folders().files}/texts-test-${Date.now()}.db`
  const texts = new TextStore(textsIn(file))
  texts.put('first', textOf('آج ہم سالن بنائیں گے', 'The red kites are back.'))
  texts.put('second', textOf('Kites need wind.'))
  texts.put('silent')
  same(secondsOf(texts, 'سالن'), ['first 0'], 'Urdu')
  same(secondsOf(texts, 'KITES'), ['second 0', 'first 10', 'first 0'], 'English')
  same(secondsOf(texts, 'ki'), ['second 0', 'first 10', 'first 0'], 'Two letters')
  same(texts.size().videos, 2, 'The number of texts')
  check(texts.size().bytes > 0, 'They take up no room')
  texts.putDescription('second', 'دو کپ آٹا اور خمیر\nhttps://example.org')
  const below = (words: string) => [...texts.findBelow(words)].map(({ videoId }) => videoId)
  same(below('"خمیر https"'), ['second'], 'The words below a video')
  same(below('خم'), ['second'], 'Two letters below a video')
  texts.close()

  // As after a phone that ran out of power in the middle.
  const database = databaseFiles.open(file)
  database.exec('DROP TABLE words')
  database.close()
  texts.known()
  await texts.whenRepaired()
  same(secondsOf(texts, 'kites'), ['second 0', 'first 10', 'first 0'], 'The repaired index')
  same(below('آٹا'), ['second'], 'The repaired index of the words below')
  texts.keepOnly((videoId) => videoId === 'first')
  same(secondsOf(texts, 'kites'), ['first 10', 'first 0'], 'Without the removed video')
  same(below('آٹا'), [], 'Without the words of the removed video')
  texts.startAgain()
  same(texts.size(), { videos: 0, bytes: 0 }, 'The size')
  texts.close()
  databaseFiles.remove(file)
})

test('finds words among the texts of 2,000 videos within half a second', () => {
  const file = `${engine.folders().files}/texts-speed-${Date.now()}.db`
  const texts = new TextStore(textsIn(file))
  const words = Array.from({ length: 1500 }, (_, i) => `w${((i * 7919) % 100_003).toString(36)}`)
  let next = 1
  const word = () => words[(next = (next * 48_271) % 2_147_483_647) % words.length]!
  const sentence = () => Array.from({ length: 60 }, word).join(' ')
  for (let video = 0; video < 2000; video++) {
    texts.put(`video ${video}`, textOf(sentence(), video === 7 ? 'one zanzibar' : sentence()))
  }
  for (const wanted of ['zanzibar', words[1]!, 'w1']) {
    const begun = Date.now()
    let found = 0
    const places = texts.find(wanted)[Symbol.iterator]()
    while (found < 60 && !places.next().done) found++
    const took = Date.now() - begun
    check(found > 0, `${wanted} was not found`)
    check(took < 500, `${wanted} took ${took} ms`)
  }
  texts.close()
  databaseFiles.remove(file)
  return Promise.resolve()
})
