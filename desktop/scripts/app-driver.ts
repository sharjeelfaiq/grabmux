// What the speed test and the acceptance test share to drive the real app.
import { createServer } from 'node:http'
import { connect, type AddressInfo, type Socket } from 'node:net'
import { setTimeout as sleep } from 'node:timers/promises'
import type { ElectronApplication, Locator, Page } from '@playwright/test'

const BITS_PER_SECOND = 20_000_000

/** Answers every Windows file or folder picker with this path. */
export const answerPicker = (app: ElectronApplication, path: string) =>
  app.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [path] })
  }, path)

/** The first quality of a video. */
export const bestTile = (page: Page) => page.getByRole('radio', { name: / Best,/ })
export const downloadButton = (page: Page) =>
  page.getByRole('dialog').getByRole('button', { name: /^Download/ })

/** Pastes a link and waits for its details or a failure. Answers with where a failure stands. */
export async function showDetails(page: Page, id: string, timeout: number): Promise<Locator> {
  await page.getByLabel(/^(YouTube|Video) link$/).fill(`https://www.youtube.com/watch?v=${id}`)
  const ready = bestTile(page)
  const failed = page.getByRole('alert')
  await ready.or(failed).first().waitFor({ timeout })
  return failed
}

/** A proxy that passes everything on at 20 Mbps in total. It cannot read the traffic. */
export async function startSlowProxy() {
  const traffic = { bytes: 0 }
  let freeAt = 0
  const forward = (from: Socket, to: Socket) => {
    from.on('data', (data) => {
      traffic.bytes += data.length
      freeAt = Math.max(freeAt, performance.now()) + (data.length * 8000) / BITS_PER_SECOND
      from.pause()
      void sleep(Math.max(1, freeAt - performance.now())).then(() => {
        if (!to.destroyed) to.write(data)
        from.resume()
      })
    })
    from.on(
      'end',
      () => void sleep(Math.max(1, freeAt - performance.now() + 5)).then(() => to.end()),
    )
  }
  const server = createServer()
  server.on('connect', (request, client: Socket) => {
    const [host, port] = (request.url ?? '').split(':')
    const remote = connect(Number(port), host, () => {
      client.write('HTTP/1.1 200 OK\r\n\r\n')
      forward(remote, client)
      client.pipe(remote)
    })
    remote.on('error', () => client.destroy())
    client.on('error', () => remote.destroy())
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  return { server, traffic, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}` }
}

/** Notes how long the page and the backend were ever unable to react. */
export async function watchForFreezes(app: ElectronApplication, page: Page) {
  const watch = () => {
    const pauses = ((globalThis as { pauses?: number[] }).pauses = [] as number[])
    let last = performance.now()
    setInterval(() => {
      const now = performance.now()
      pauses.push(now - last - 20)
      last = now
    }, 20)
  }
  await app.evaluate(watch)
  await page.evaluate(watch)
  const read = () => {
    const pauses = (globalThis as { pauses?: number[] }).pauses ?? []
    return Math.round(Math.max(0, ...pauses.splice(0)))
  }
  return async () => ({ backend: await app.evaluate(read), page: await page.evaluate(read) })
}
