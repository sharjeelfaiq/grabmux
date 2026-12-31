import type { Session, WebContents, WebPreferences } from 'electron'
import { WATCH_SCHEME } from '@shared/facts/watch/watch-address'

/** Safety settings shared by every window. Do not loosen these. */
export const secureWebPreferences = {
  contextIsolation: true,
  sandbox: true,
  nodeIntegration: false,
  webSecurity: true,
  webviewTag: false,
} as const satisfies WebPreferences

/**
 * Packaged pages load only their own files. The development server also needs
 * inline scripts and a socket for live reload.
 */
export function contentSecurityPolicy(devServerUrl?: string): string {
  const devOrigin = devServerUrl ? new URL(devServerUrl).origin : undefined
  const devSocket = devOrigin?.replace(/^http/, 'ws')
  return [
    "default-src 'none'",
    devOrigin ? "script-src 'self' 'unsafe-inline'" : "script-src 'self'",
    devOrigin ? "style-src 'self' 'unsafe-inline'" : "style-src 'self'",
    // YouTube's picture server, for the thumbnail of the pasted video.
    `img-src 'self' data: https://i.ytimg.com ${WATCH_SCHEME}:`,
    "font-src 'self'",
    // The sounds of Grabmux, those of Windows and the videos of the history, see watch/saved-files.ts.
    `media-src 'self' ${WATCH_SCHEME}:`,
    devOrigin ? `connect-src 'self' ${devSocket}` : "connect-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ')
}

export function applyContentSecurityPolicy(session: Session, policy: string): void {
  session.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': [policy] },
    })
  })
}

/** The window shows the app's own page and nothing else. */
export function blockNavigation(contents: WebContents): void {
  contents.on('will-navigate', (event) => {
    // Only the page itself may be opened again, after an error in it.
    if (event.url !== contents.getURL()) event.preventDefault()
  })
  contents.on('will-redirect', (event) => event.preventDefault())
  contents.on('will-attach-webview', (event) => event.preventDefault())
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
}

/** Chromium fetches spelling dictionaries from Google, which Grabmux never contacts. */
export function disableSpellChecker(session: Session): void {
  session.setSpellCheckerEnabled(false)
}

export function denyPermissions(session: Session): void {
  // A video may fill the whole screen.
  session.setPermissionRequestHandler((_contents, permission, callback) =>
    callback(permission === 'fullscreen'),
  )
  // Which loudspeakers there are, to notice that headphones were pulled out. A microphone is a request.
  session.setPermissionCheckHandler(
    (_contents, permission, _origin, { mediaType }) =>
      permission === 'media' && mediaType === 'audio',
  )
}
