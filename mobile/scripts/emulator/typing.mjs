// Words that the tests type into a field of the app.
import { look, shell, sleep, touchField } from './phone.mjs'

const FIELD = 'android.widget.EditText'
const TIMES = 3

const holds = (words) =>
  look().some(({ type, words: all }) => type === FIELD && all.includes(words))
const hasKeyboard = () => /mInputShown=true/.test(shell('dumpsys input_method'))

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
    await touchField(field)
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
