// Waiting videos in another order, with a finger that holds and drags. Which row makes room when is in
// desktop/tests/unit/queue/order.test.ts. Here is what only a real Android shows.
import { canBeFelt, dragging, dragOver, tapsGiven } from './fingers.mjs'
import {
  addToQueue,
  check,
  emptyQueue,
  look,
  openDownloads,
  picture,
  restart,
  runTests,
  shell,
  showClip,
  sleep,
  test,
  touchInMenu,
  until,
} from './phone.mjs'
import { filmed } from './playing.mjs'
import { isPart, placeOf } from './swiping.mjs'

const FIRST = 'Local: clip'
const SECOND = 'Local: second clip'
/** The two as they stand below each other. */
const order = () =>
  look()
    .flatMap(({ words, type, box }) =>
      type.endsWith('TextView') && [FIRST, SECOND].includes(words[0]) ? [[box.top, words[0]]] : [],
    )
    .sort(([one], [other]) => one - other)
    .map(([, title]) => title)
    .join(', ')
const isOrder = (...titles) => until(() => order() === titles.join(', '), `the order ${titles}`, 20)

test('puts two videos into the queue', async () => {
  // The tests before may have left some.
  await emptyQueue()
  for (const wants of ['', '/second']) {
    await restart(wants)
    await showClip()
    await addToQueue()
  }
  await openDownloads()
  await isOrder(FIRST, SECOND)
})

test('puts a video above another one with a finger, and below it again', async () => {
  const [top, low] = [placeOf(FIRST), placeOf(SECOND)]
  filmed('dragged-up', dragging(low, { x: top.x, y: top.y - 60 }))
  await isOrder(SECOND, FIRST)
  picture('dragged')
  const [now, next] = [placeOf(SECOND), placeOf(FIRST)]
  const before = canBeFelt() ? tapsGiven() : null
  dragOver(now, { x: next.x, y: next.y + 60 })
  await isOrder(FIRST, SECOND)
  // One for holding, and one for the place that it has passed.
  if (before !== null) check(tapsGiven() - before >= 2, 'The hand did not feel the new place')
  // It went up and down, and never to the part beside it.
  await isPart('Downloading')
})

test('scrolls with a quick finger, and turns the page as before', async () => {
  const { x, y } = placeOf(SECOND)
  shell(`input swipe ${x} ${y} ${x} ${y - 300} 200`)
  await sleep(1500)
  check(order() === [FIRST, SECOND].join(', '), 'A quick finger has moved a video')
})

test('does the same in the menu, and still knows it after a restart', async () => {
  await touchInMenu(SECOND, `To the top: ${SECOND}`)
  shell('input keyevent KEYCODE_BACK')
  await isOrder(SECOND, FIRST)
  await restart()
  await openDownloads()
  await isOrder(SECOND, FIRST)
  await emptyQueue()
})

await runTests('Another order')
