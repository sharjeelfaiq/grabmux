import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { createServer, type Socket } from 'node:net'
import { createInterface } from 'node:readline'
import { launchApp, NO_INTERNET, projectRoot } from './launch'
import { saveTo } from './screen'

const electronPath = createRequire(import.meta.url)('electron') as string

/** What the command said, as grabmux.exe would show it. */
export interface Said {
  code: number | null
  output: string
  errors: string
  progress: string[]
}

export interface TypedCommand {
  /** Everything that was said until now. */
  said: Said
  /** Ctrl+C. */
  stop: () => void
  /** The terminal is closed. */
  leave: () => void
  /** Another program writes a line to the command. */
  write: (line: string) => void
  ended: Promise<Said>
  /** The Grabmux that was started for it. It ends at once if another one is open. */
  gone: Promise<unknown>
  kill: () => void
}

interface Place {
  profile: string
  programs: string
}

const start = ({ profile, programs }: Place, ...args: string[]) =>
  spawn(electronPath, [projectRoot, `--user-data-dir=${profile}`, NO_INTERNET, ...args], {
    cwd: process.cwd(),
    env: { ...process.env, GRABMUX_TEST_PROGRAMS: programs },
    stdio: 'ignore',
  })

/** What a click in the Start menu does while Grabmux is running. */
export const openAgain = (place: Place) => once(start(place), 'exit')

/** Stands in for grabmux.exe, whose own test is command.spec.ts. Starts Grabmux as it does. */
export function type(
  args: string[],
  { profile, programs, folder = projectRoot }: Place & { folder?: string },
): TypedCommand {
  const id = randomBytes(16).toString('hex')
  const said: Said = { code: null, output: '', errors: '', progress: [] }
  let socket: Socket | undefined
  const send = (kind: string, text = '') =>
    socket?.write(`${kind}${Buffer.from(text).toString('base64')}\n`)
  const server = createServer()
  const connection = once(server, 'connection')
  const ended = new Promise<Said>((done) => {
    server.once('connection', (connected) => {
      socket = connected
      server.close()
      connected.on('error', () => undefined)
      connected.once('close', () => done(said))
      createInterface({ input: connected }).on('line', (line) => {
        const text = Buffer.from(line.slice(1), 'base64').toString()
        if (line[0] === 'o') said.output += text
        if (line[0] === 'e') said.errors += text
        if (line[0] === 'p') said.progress.push(text)
        if (line[0] === 'x') said.code = Number(text)
      })
      for (const arg of args) send('a', arg)
      send('f', folder)
      send('w')
      send('g')
    })
  })
  // On Windows the pipe has this name. Elsewhere it is a file that is gone afterwards.
  const pipe = `\\\\.\\pipe\\grabmux-${id}`
  server.listen(pipe)
  const app = start({ profile, programs }, `--terminal=${id}`)
  return {
    said,
    stop: () => send('s'),
    leave: () => socket?.destroy(),
    // The command waits for Grabmux too.
    write: (line) => void connection.then(() => send('i', line)),
    ended,
    gone: once(app, 'exit'),
    kill: () => void app.kill(),
  }
}

/** Somebody who has used the window before, with this folder. */
export async function usedBefore(
  { profile, programs }: Place,
  /** Without it, the folder stays as it is. */
  folder: string | null,
  settings: object = {},
): Promise<void> {
  const app = await launchApp(profile, [], programs)
  const page = await app.firstWindow()
  await page.evaluate((settings) => {
    const { grabmux } = window as unknown as {
      grabmux: { setSettings(input: object): Promise<unknown> }
    }
    return grabmux.setSettings({ noticeRead: true, ...settings })
  }, settings)
  if (folder !== null) await saveTo(app, page, folder)
  await app.close()
}
