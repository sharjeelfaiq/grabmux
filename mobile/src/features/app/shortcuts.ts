import { useAppStore } from '@shared/ui/app/app-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { AppState, ToastAndroid } from 'react-native'
import engine, { type Shortcut } from '../../../modules/grabmux-engine'
import { BAR_WORDS, openExtra, paste, showPart, showStatuses } from './place-store'
import { useStatusStore } from '../statuses/status-store'
import { showText } from './text-store'

const STILL_OPEN = 'This is still open. Close it, then press Paste.'

/** What Android shows while the user holds the icon of the app, and what each line does. */
const OPEN: Record<Shortcut, () => void> = {
  paste: () => void pasteInFront(),
  statuses: openStatuses,
  downloading: () => showPart('downloading'),
}

/** Android lets an app read what was copied only once its window has the focus. */
const inFront = () =>
  new Promise<void>((done) => {
    const front = AppState.addEventListener('focus', () => finish())
    const finish = () => {
      front.remove()
      done()
    }
    void engine.hasFocus().then((hasFocus) => hasFocus && finish())
  })

async function pasteInFront(): Promise<void> {
  const { status } = useVideoStore.getState().state
  // The user may have made choices for it.
  if (status !== 'empty' && status !== 'rejected') {
    return ToastAndroid.show(STILL_OPEN, ToastAndroid.LONG)
  }
  showText(null)
  useAppStore.getState().openPage('home')
  await inFront()
  await paste()
}

/** Those with a tick keep it. */
function openStatuses(): void {
  if (!useStatusStore.getState().isOpen) return showStatuses()
  showText(null)
  openExtra(null)
  useAppStore.getState().openPage('home')
}

async function openPressed(): Promise<void> {
  const name = await engine.takeShortcut()
  if (!name || !(name in OPEN)) return
  const { noticeRead } = useAppStore.getState().settings ?? (await grabmux.getSettings())
  // The first page with its notice comes before everything.
  if (noticeRead) OPEN[name]()
  else showPart('saved')
}

export function followShortcuts(): () => void {
  const { paste, statuses, downloading } = BAR_WORDS
  void engine.showShortcuts({ paste, statuses, downloading }).catch(() => undefined)
  const pressed = engine.addListener('onShortcut', () => void openPressed())
  void openPressed()
  return () => pressed.remove()
}
