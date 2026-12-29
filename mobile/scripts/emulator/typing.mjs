// Words that the tests type into a field of the app.
import { tapIn } from './fingers.mjs'
import { api, look, shell, sleep, touchField, until } from './phone.mjs'

const FIELD = 'android.widget.EditText'
const TIMES = 3

const holds = (words) =>
  look().some(({ type, words: all }) => type === FIELD && all.includes(words))
const hasKeyboard = () => /mInputShown=true/.test(shell('dumpsys input_method'))

/**
 * Touches a field, and gives the keyboard time until it can take letters. Says whether there is one. The keyboard of
 * Android 16 takes the touches of Android's own command for a pen. It then explains pens in a window with a field of
 * its own, which takes the letters.
 */
export async function openKeyboard(field) {
  await touchField(field, api >= 36 ? tapIn : undefined)
  for (const end = Date.now() + 10_000; Date.now() < end; await sleep(500)) {
    if (!hasKeyboard()) continue
    await sleep(1500)
    return true
  }
  return false
}
/** With Back, as people do. */
export async function closeKeyboard() {
  shell('input keyevent KEYCODE_BACK')
  await until(() => !hasKeyboard(), 'the keyboard gone', 20)
  await sleep(1000)
}

async function arrive(words) {
  for (const end = Date.now() + 20_000; Date.now() < end; await sleep(500)) {
    if (holds(words)) return true
  }
  return false
}

/**
 * While the keyboard of a busy phone is still starting, Android can throw letters away ("Session id mismatch"
 * in its log) before the app hears of them. Then the field is taken anew, and the log of the test says so.
 */
export async function typeInto(field, words) {
  for (let i = 0; i < TIMES; i++) {
    await openKeyboard(field)
    shell(`input text '${words.replaceAll(' ', '%s')}'`)
    if (await arrive(words)) return
    console.log(`     Android has lost letters of "${words}"`)
    shell(`input keyevent KEYCODE_MOVE_END${' KEYCODE_DEL'.repeat(words.length)}`)
    // Only with a keyboard, because Back would leave the page otherwise.
    if (hasKeyboard()) shell('input keyevent KEYCODE_BACK')
    await sleep(2000)
  }
  throw new Error(`The field ${field} never had the words: ${words}`)
}

/**
 * Such a keyboard can also take the beginning of the Enter key. Android then only closes the keyboard, the cursor
 * stays in the field, and the app hears nothing. So the key is pressed again, and the log of the test says so.
 */
export async function pressEnter(hasWorked) {
  for (let i = 0; i < TIMES; i++) {
    shell('input keyevent KEYCODE_ENTER')
    for (const end = Date.now() + 15_000; Date.now() < end; await sleep(500)) {
      if (hasWorked()) return
    }
    console.log('     Android has lost the Enter key')
  }
  throw new Error('The Enter key did nothing')
}
