// The notifications of the app: what Android has of them, and a finger on their buttons.
import {
  APP,
  check,
  find,
  look,
  notices,
  picture,
  shell,
  size,
  sleep,
  touch,
  waitFor,
} from './phone.mjs'

/** All that Android notes about the notification with these words, or undefined. */
export const noticeOf = (words) =>
  notices()
    .split(/^(?= +NotificationRecord\()/m)
    .find((one) => one.includes(`pkg=${APP} `) && words.test(one))

/** The names of its buttons, in their order. */
export const buttonsOf = (notice) =>
  [...notice.matchAll(/^ *\[\d+\] "([^"]*)" -> /gm)].map(([, name]) => name)

/** Folds the notifications out and presses a button of the last one with this title. */
async function pressInShade(title, button) {
  const { width, height } = size()
  // Android 10 goes on describing the app behind the notifications until a finger touches them.
  for (let i = 0; i < 4 && !find(/^(Manage|Clear all)$/i); i++) {
    shell('cmd statusbar expand-notifications')
    await sleep(1500)
    if (i > 0)
      shell(`input swipe ${width >> 1} ${height >> 1} ${width >> 1} ${(height >> 1) - 60} 200`)
  }
  picture(`notification-${button.source.replaceAll(/\W/g, '')}`)
  if (!find(button)) {
    // The notification is folded. Pulling at it shows its buttons.
    // The last one, because above it can be the news of an earlier download that ended.
    await waitFor(title, 15)
    const { box } = look().findLast(({ words }) => words.some((text) => title.test(text)))
    shell(`input swipe ${width >> 1} ${box.top} ${width >> 1} ${box.top + 500} 600`)
    await sleep(1000)
    picture(`notification-${button.source.replaceAll(/\W/g, '')}-open`)
  }
  await touch(button, 15)
}

/** Some versions never describe their notifications. Then Android gets what the button sends. */
export async function pressOrSend(title, button, command) {
  try {
    await pressInShade(title, button)
  } catch (error) {
    check(/^(Not on the screen|Behind)/.test(error.message), error.message)
    console.log('     The button was not found, so its message was sent without a touch')
    shell(`su 0 ${command}`)
  }
  shell('cmd statusbar collapse')
}
