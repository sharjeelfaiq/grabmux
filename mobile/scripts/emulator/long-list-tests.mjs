// Five thousand saved videos on one page, with touches of Android. Which of them are drawn is in
// tests/unit/saved/long-list.test.tsx. Here is what only a real Android shows, and how much it takes.
import {
  APP,
  check,
  control,
  find,
  goHome,
  look,
  picture,
  pressDownload,
  restart,
  runTests,
  shell,
  showClip,
  size,
  sleep,
  test,
  touch,
  until,
  waitFor,
} from './phone.mjs'
import { filmed } from './playing.mjs'

const titles = () =>
  look().flatMap(({ words, type }) =>
    type.endsWith('TextView')
      ? (/^Video (\d+)$/
          .exec(words[0] ?? '')
          ?.slice(1)
          .map(Number) ?? [])
      : [],
  )
/** The newest one that can be seen, or null. */
const newest = () => {
  const seen = titles()
  return seen.length > 0 ? Math.max(...seen) : null
}
const memory = () =>
  Math.round(Number(/TOTAL( PSS:)?\s+(\d+)/.exec(shell(`dumpsys meminfo ${APP}`))?.[2]) / 1024)
/** One after the other without a rest, so that a slow computer does not wait between them. */
function fling(times, way = 'down') {
  const { width, height } = size()
  const places = [Math.round(height * 0.75), Math.round(height * 0.25)]
  const [from, to] = way === 'down' ? places : places.reverse()
  const one = `input swipe ${width >> 1} ${from} ${width >> 1} ${to} 120`
  shell(Array(times).fill(one).join('; '))
}
/** What Android counted for the app while it scrolled. */
function scrolled() {
  shell(`dumpsys gfxinfo ${APP} reset`)
  fling(15)
  fling(15, 'up')
  const facts = shell(`dumpsys gfxinfo ${APP}`)
  const read = (name) => /\d+/.exec(facts.split(`${name}:`)[1] ?? '')?.[0] ?? '?'
  const late = /Janky frames: (\d+) \(([\d.]+)%\)/.exec(facts)
  return `${read('Total frames rendered')} pictures, ${late?.[1] ?? '?'} of them late (${late?.[2] ?? '?'}%), half within ${read('50th percentile')} ms, 90% within ${read('90th percentile')} ms`
}

test('scrolls through thousands without a button, and takes no more memory for it', async () => {
  await restart('/many')
  await waitFor('Video 5000', 60)
  check(!find('Show more'), 'There is a button')
  const before = memory()
  const calm = scrolled()
  fling(60)
  await sleep(2000)
  const far = newest()
  check(far !== null && far < 4900, `It came to ${far}`)
  const after = memory()
  console.log(`     Without a download: ${calm}`)
  console.log(`     Memory: ${before} MB at first, ${after} MB after ${5000 - far} videos`)
  check(after - before < 150, 'It takes more and more memory')
})

test('leads to Search from far down, after a little way up', async () => {
  check(!find('Search'), 'Search is there although the page went down')
  const { width, height } = size()
  const [x, low, high] = [width >> 1, Math.round(height * 0.6), Math.round(height * 0.4)]
  shell(`input swipe ${x} ${high} ${x} ${low} 400`)
  await waitFor('Search', 10)
  picture('low-title')
  shell(`input swipe ${x} ${low} ${x} ${high} 400`)
  await until(() => !find('Search'), 'the page without its title', 10)
})

test('goes to the oldest one with the handle at the edge', async () => {
  await touch(/^Saved(,|$)/)
  await waitFor('Video 5000', 20)
  const { width, height } = size()
  const dp = Number(/(\d+)\s*$/.exec(shell('wm density').trim())[1]) / 160
  const { top } = look().find(
    ({ type, box }) =>
      type.endsWith('ScrollView') && box.left <= 0 && box.right >= width && box.bottom > height / 2,
  ).box
  const x = Math.round(width - 14 * dp)
  // Below the low title, which can lie over the page.
  const y = Math.round(top + 98 * dp)
  // It comes with the first move of a finger, and goes when nothing moves for a moment.
  shell(`input swipe ${width >> 1} ${height >> 1} ${width >> 1} ${(height >> 1) - 60} 100`)
  filmed('scroll-handle', `input swipe ${x} ${y} ${x} ${height - 5} 3000`)
  await until(() => titles().includes(1), 'the oldest one', 20)
  picture('scroll-handle-end')
})

test('keeps its place in another part, and goes to the newest one with a press on its own', async () => {
  fling(3, 'up')
  await sleep(2000)
  const before = newest()
  check(before !== null && before < 1000, `It is at ${before}`)
  await touch(/^Downloading(,|$)/)
  await waitFor('Next')
  await touch(/^Saved(,|$)/)
  await sleep(1000)
  check(newest() === before, `It was at ${before} and is at ${newest()}`)
  await touch(/^Saved(,|$)/)
  await waitFor('Video 5000', 20)
})

test('scrolls through them while a video downloads', async () => {
  await showClip()
  await control('slow=1')
  await pressDownload()
  await sleep(2000)
  await goHome()
  console.log(`     During a download: ${scrolled()}`)
  await control('')
  await touch(/^Downloading(,|$)/)
  await waitFor('Saved and checked', 120)
  await restart()
})

await runTests('long list')
