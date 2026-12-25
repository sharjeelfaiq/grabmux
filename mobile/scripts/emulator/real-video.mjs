// One real video from YouTube on the emulator, by hand and never as a part of the automatic tests.
// It is "Big Buck Bunny" by the Blender Foundation, whose licence (CC BY 3.0) lets everyone save it.
// YouTube may refuse the address of a data centre. That is written down, and nothing is tried to
// get around it.
import {
  APP,
  find,
  look,
  picture,
  pressDownload,
  runTests,
  saved,
  shell,
  share,
  sleep,
  test,
  touch,
  waitFor,
} from './phone.mjs'

const LINK = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ'
const words = () =>
  look()
    .flatMap(({ words }) => words)
    .join(' | ')

test('reads and saves one real video in the smallest size', async () => {
  shell(`pm clear ${APP}`)
  // Without the address of the tests, this is the real app.
  shell(`am start -W -n ${APP}/.MainActivity`)
  await waitFor(/^(YouTube|Video) link$/, 60)
  await touch('I understand')
  const start = Date.now()
  share(LINK)
  await waitFor(/^(Plays anywhere,|For a problem report)/, 120)
  console.log(`     Answer after ${Math.round((Date.now() - start) / 1000)} s`)
  picture('real-video')
  if (find('For a problem report:')) {
    await touch('Open log')
    await sleep(1500)
    throw new Error(`YouTube did not give the details.\n${words()}`)
  }
  await touch(/^Audio only/)
  const before = saved().length
  await pressDownload()
  if (find('Allow')) await touch('Allow')
  await waitFor(/^(Saved and checked|For a problem report:)$/, 300)
  picture('real-video-end')
  if (saved().length === before) throw new Error(`It was not saved.\n${words()}`)
  console.log(`     ${words()}`)
})

await runTests('real-video')
