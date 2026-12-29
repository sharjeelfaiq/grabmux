import { app, type WebContents } from 'electron'

/** The buttons on a video that plays go after some seconds, see motion.css. */
const ALWAYS_THERE = '.quiet.is-quiet { opacity: 1 !important; pointer-events: auto !important }'

/** Whoever uses a screen reader does not move the mouse, so for them nothing disappears. */
export function showAllToReaders(page: WebContents): void {
  let key: Promise<string> | null = null
  const look = () => {
    if (page.isDestroyed()) return
    if (app.accessibilitySupportEnabled) key ??= page.insertCSS(ALWAYS_THERE)
    else if (key) {
      void key.then((key) => page.removeInsertedCSS(key))
      key = null
    }
  }
  page.on('dom-ready', () => {
    // A page that was loaded again has lost it.
    key = null
    look()
  })
  app.on('accessibility-support-changed', look)
  page.once('destroyed', () => app.off('accessibility-support-changed', look))
}
