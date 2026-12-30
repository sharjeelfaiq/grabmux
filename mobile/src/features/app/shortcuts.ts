import { useAppStore } from '@shared/ui/app/app-store'
import { wayToOpen } from '@shared/ui/listen/listen-view'
import { useHistoryStore } from '@shared/ui/saved/history-store'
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

/** A button of a notification. What it is about can be gone from the list by now. */
async function openButton(name: string): Promise<void> {
  const [press, number] = name.split(' ')
  const id = Number(number)
  if (press === 'again') {
    showPart('downloading')
    return useHistoryStore.getState().retry(id)
  }
  showPart('saved')
  await useHistoryStore.getState().load()
  const item = useHistoryStore.getState().items?.find((item) => item.id === id)
  if (item) wayToOpen(item).run()
}

async function openPressed(): Promise<void> {
  const name = await engine.takeShortcut()
  const isButton = name !== null && /^(watch|again) \d+$/.test(name)
  if (!isButton && !(name && name in OPEN)) return
  const { noticeRead } = useAppStore.getState().settings ?? (await grabmux.getSettings())
  // The first page with its notice comes before everything.
  if (!noticeRead) showPart('saved')
  else if (isButton) await openButton(name)
  else OPEN[name as Shortcut]()
}

export function followShortcuts(): () => void {
  const { paste, statuses, downloading } = BAR_WORDS
  void engine.showShortcuts({ paste, statuses, downloading }).catch(() => undefined)
  const pressed = engine.addListener('onShortcut', () => void openPressed())
  void openPressed()
  return () => pressed.remove()
}
