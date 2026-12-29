// The picture of a video goes from its panel to Downloading, and on to what it became, with the animations of Android.
// When it moves and when it does not is in tests/unit/downloads/travelling-picture.test.tsx. Here is what only a real
// Android shows.
import {
  addToQueue,
  check,
  emptyQueue,
  find,
  goHome,
  look,
  openDownloads,
  picture,
  restart,
  runTests,
  setMotion,
  showClip,
  sleep,
  test,
  touch,
  waitFor,
} from './phone.mjs'
import { filmed } from './playing.mjs'

/** The middle of the button that saves the video in the panel. */
function placeOfDownload() {
  const isIt = ({ words, type }) =>
    type === 'android.widget.Button' && words.some((text) => /^Download(,|$)/.test(text))
  const { left, top, right, bottom } = look().find(isIt).box
  return `${(left + right) >> 1} ${(top + bottom) >> 1}`
}

test('goes from the panel to Downloading, and a point says that something is new', async () => {
  await restart()
  await showClip()
  filmed('travel-start', `input tap ${placeOfDownload()}`)
  await waitFor('Saved and checked', 90)
  // The copy has gone, and the page is whole.
  await sleep(1000)
  picture('travel-saved')
  await waitFor(/^Saved, \d+ new$/)
  await touch(/^Saved, \d+ new$/)
  await waitFor('Watch: Local: clip')
  check(!find(/^Saved, \d+ new$/), 'The point is still there')
  picture('travel-seen')
})

test('goes to its row in the queue', async () => {
  await openDownloads()
  await showClip()
  await addToQueue()
  await waitFor(/^More: Local: clip/)
  await sleep(1000)
  picture('travel-queue')
  await emptyQueue()
  await goHome()
})

setMotion(true)
try {
  await runTests('follows a video')
} finally {
  setMotion(false)
}
