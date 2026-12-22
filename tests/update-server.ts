import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'

/** Files by name. A slow file arrives in pieces, so its progress can be seen. */
export type Files = Map<string, { data: Buffer; pieceDelay?: number }>

/** Serves new versions the way a release page does, only on this PC. */
export async function startUpdateServer(files: Files) {
  const seen: { path: string; id: string | undefined }[] = []
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://127.0.0.1').pathname.slice(1)
    seen.push({ path, id: request.headers['x-user-staging-id']?.toString() })
    const file = files.get(decodeURIComponent(path))
    if (!file) {
      response.writeHead(404).end()
      return
    }
    void (async () => {
      const { data, pieceDelay = 0 } = file
      response.writeHead(200, { 'content-length': data.length })
      const size = Math.ceil(data.length / 10)
      for (let at = 0; at < data.length; at += size) {
        response.write(data.subarray(at, at + size))
        if (pieceDelay) await new Promise((resolve) => setTimeout(resolve, pieceDelay))
      }
      response.end()
    })()
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  return {
    url: `http://127.0.0.1:${port}`,
    seen,
    close: () => {
      server.closeAllConnections()
      server.close()
    },
  }
}

/** The description of a version that electron-builder writes beside an installer. */
export function describeVersion(version: string, name: string, data: Buffer): Buffer {
  const sha512 = createHash('sha512').update(data).digest('base64')
  return Buffer.from(
    [
      `version: ${version}`,
      'files:',
      `  - url: ${name}`,
      `    sha512: ${sha512}`,
      `    size: ${data.length}`,
      `path: ${name}`,
      `sha512: ${sha512}`,
      "releaseDate: '2026-12-22T00:00:00.000Z'",
      '',
    ].join('\n'),
  )
}
