import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { protocol } from 'electron'
import { WATCH_SCHEME } from '@shared/facts/watch/watch-address'

export const APP_SCHEME = 'app'
export const APP_URL = `${APP_SCHEME}://grabmux/index.html`

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.wav': 'audio/wav',
}

/** Must run before the app is ready. */
export function registerSchemes(): void {
  protocol.registerSchemesAsPrivileged([
    // Only a scheme with streams can play the sounds.
    { scheme: APP_SCHEME, privileges: { standard: true, secure: true, stream: true } },
    // Videos are read in parts while they play.
    { scheme: WATCH_SCHEME, privileges: { standard: true, secure: true, stream: true } },
  ])
}

/** Returns the file for a page URL, or undefined if it is outside the folder. */
export function resolvePageFile(root: string, url: string): string | undefined {
  const base = resolve(root)
  try {
    const file = resolve(base, `.${decodeURIComponent(new URL(url).pathname)}`)
    return file.startsWith(base + sep) ? file : undefined
  } catch {
    return undefined
  }
}

/** Serves the built page with its security policy, without file:// access. */
export function serveApp(root: string, policy: string): void {
  protocol.handle(APP_SCHEME, async (request) => {
    const file = resolvePageFile(root, request.url)
    const type = file && CONTENT_TYPES[extname(file)]
    if (!file || !type) return new Response('Not found', { status: 404 })
    try {
      return new Response(new Uint8Array(await readFile(file)), {
        headers: { 'Content-Type': type, 'Content-Security-Policy': policy },
      })
    } catch {
      return new Response('Not found', { status: 404 })
    }
  })
}
