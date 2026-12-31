// Several saved videos at once, with a finger that holds and drags. What the line above the bar does with them is in
// tests/unit/saved/choosing.test.tsx. Here is what only a real Android shows.
import {
  check,
  find,
  goHome,
  look,
  picture,
  pressDownload,
  restart,
  runTests,
  saved,
  shell,
  showClip,
  sleep,
  startOver,
  test,
  touch,
  touchInMenu,
  until,
  waitFor,
  waitStill,
} from './phone.mjs'
import { isSilent } from './playing.mjs'
import { dragOver } from './fingers.mjs'
import { isPart, placeOf, swipeAside } from './swiping.mjs'

const FIRST = 'Local: clip'
const SECOND = 'Local: second clip'
const tick = (title) => `Choose: ${title}`
const count = () =>
  look().flatMap(({ words }) => words.filter((text) => /^\d+ chosen/.test(text)))[0]
const isOver = () => until(() => !count(), 'the end of choosing', 20)

test('saves two videos to choose', async () => {
  // The tests before have saved some too.
  await startOver()
  for (const wants of ['', '/second']) {
    await restart(wants)
    await showClip()
    await pressDownload()
    await waitFor('Saved and checked', 90)
  }
})

test('chooses all on the way of a finger, and plays nothing', async () => {
  await goHome()
  await waitStill(`Watch: ${SECOND}`)
  dragOver(placeOf(`Watch: ${SECOND}`), placeOf(`Watch: ${FIRST}`))
  await waitFor(/^2 chosen, /)
  picture('chosen-two')
  await isSilent()
  // A press takes one out, and the last one ends it.
  await touch(tick(FIRST))
  await waitFor(/^1 chosen, /)
  await touch(tick(SECOND))
  await isOver()
  check(find(`Watch: ${FIRST}`), 'The list is not as before')
})

test('stays on its page while something is chosen, and ends with Back', async () => {
  await touchInMenu(FIRST, `Select: ${FIRST}`)
  await waitFor(/^1 chosen, /)
  await touch('Choose all')
  await waitFor(/^2 chosen, /)
  swipeAside('left')
  await sleep(1500)
  check(count(), 'The page has turned')
  shell('input keyevent KEYCODE_BACK')
  await isOver()
  await isPart('Saved')
})

test('hands all files to the other app in one step', async () => {
  await touchInMenu(FIRST, `Select: ${FIRST}`)
  await touch('Choose all')
  await touch('Send')
  picture('chosen-send')
  await touch('Share')
  await sleep(4000)
  picture('chosen-shared')
  const sent = shell('dumpsys activity activities')
  check(/android\.intent\.action\.(CHOOSER|SEND_MULTIPLE)/.test(sent), 'Android shows no apps')
  shell('input keyevent KEYCODE_BACK')
  await waitFor(/^2 chosen, /)
})

test('deletes the files of all after one question', async () => {
  const before = saved().length
  await touch('Delete files')
  await waitFor('Delete these 2 files?')
  picture('chosen-delete')
  await touch('Delete the files')
  await isOver()
  await until(() => saved().length === before - 2, 'the files to disappear', 20)
})

await runTests('Choose several')
