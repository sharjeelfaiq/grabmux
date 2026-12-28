/** Serves out/ with the addresses and headers of vercel.json, for the tests on this PC. */
import { readFile } from 'node:fs/promises'
import { createServer, type IncomingMessage } from 'node:http'
import path from 'node:path'
import { TEST_HOST, TEST_PORT, TEST_SERVER } from '../scripts/test-server.ts'
import { allowVisits, type Hosting } from '../src/lib/visits.ts'

const website = path.join(import.meta.dirname, '..')
const out = path.join(website, 'out')
const hosting = JSON.parse(await readFile(path.join(website, 'vercel.json'), 'utf8')) as Hosting & {
  redirects: { source: string; destination: string; has?: unknown }[]
}
// With the ID of the tests, the headers are the ones that count-visits.ts would write.
const { headers, redirects } = process.env.VISITS_TEST_ID ? allowVisits(hosting, true) : hosting
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}

/**
 * On a busy machine, the engine of Safari sometimes never opens a page that comes with this header, a known
 * fault of WebKit on Linux: 4 of 1,300 pages on GitHub, and none of 2,300 without the header (GM-438). So only a
 * page that it opens goes without. The test of the headers asks for them itself and gets all of them. Take this
 * out once https://bugs.webkit.org/show_bug.cgi?id=325840 is repaired.
 */
const isLeftOut = (header: string, { headers }: IncomingMessage) =>
  header === 'Cross-Origin-Opener-Policy' &&
  /AppleWebKit(?!.*Chrome)/.test(headers['user-agent'] ?? '')

const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url!, TEST_SERVER)
  for (const { source, headers: list } of headers) {
    if (!new RegExp(`^${source}$`).test(pathname)) continue
    for (const { key, value } of list) {
      // A test on http:// must not be sent to https://.
      if (key === 'Strict-Transport-Security' || isLeftOut(key, request)) continue
      response.setHeader(key, value.replace('; upgrade-insecure-requests', ''))
    }
  }
  const moved = redirects.find(({ source, has }) => !has && source === pathname)
  if (moved) {
    response.writeHead(308, { Location: moved.destination }).end()
    return
  }
  const name = pathname === '/' ? 'index.html' : pathname.slice(1)
  const file = path.join(out, path.extname(name) ? name : `${name}.html`)
  const isInside = file.startsWith(out + path.sep)
  const found = isInside ? await readFile(file).catch(() => null) : null
  response.statusCode = found ? 200 : 404
  const type = found ? TYPES[path.extname(file)] : TYPES['.html']
  // A kind of file that is missing above fails the test of the page that uses it (GM-431).
  if (!type) response.statusCode = 500
  response.setHeader('Content-Type', type ?? 'application/octet-stream')
  response.end(found ?? (await readFile(path.join(out, '404.html'))))
})
// Node closes a quiet connection after five seconds, maybe just when a browser sends its next request on it.
server.keepAliveTimeout = 10 * 60_000
server.listen(Number(process.env.PORT ?? TEST_PORT), TEST_HOST)
