import { readFile, writeFile } from 'node:fs/promises'
import { SYSTEM } from '@platform/system'
import { APP_NAME } from '@shared/app-info'
import { z } from 'zod'
import { hidePrivateText } from '@shared/backend/common/private-text'

const KEPT = 10
const MOST_FRAMES = 12
const MOST_LETTERS = 300

const crashSchema = z.object({
  at: z.number(),
  version: z.string(),
  /** "page" is what the user sees, and "backend" does the work behind it. "system" is told by the system. */
  where: z.enum(['page', 'backend', 'system']),
  text: z.string(),
})
type Crash = z.infer<typeof crashSchema>

/**
 * The last errors that nobody expected, in a small file on the device. Nothing is sent. Each line is one
 * of them, because the Android app also adds those of its Kotlin code, see Crashes.kt.
 */
export class Crashes {
  private work: Promise<unknown> = Promise.resolve()

  constructor(
    private readonly file: string,
    private readonly version: string,
  ) {}

  note(where: Crash['where'], error: unknown): Promise<void> {
    const crash = { at: Date.now(), version: this.version, where, text: crashText(error) }
    const add = async () => {
      const kept = [...(await this.read()), crash].slice(-KEPT)
      await writeFile(this.file, kept.map((one) => `${JSON.stringify(one)}\n`).join(''))
    }
    // One after the other, or one would write over the other. A full drive is no reason to fail again.
    const done = this.work.then(add).catch(() => undefined)
    this.work = done
    return done
  }

  async count(): Promise<number> {
    await this.work
    return (await this.read()).length
  }

  /** What the user can copy into a report, the newest first. */
  async report(): Promise<string> {
    await this.work
    const crashes = (await this.read()).reverse()
    const head = `${APP_NAME} ${this.version} on ${SYSTEM}, errors on this device: ${crashes.length}`
    const parts = crashes.map(
      ({ at, version, where, text }) =>
        `${new Date(at).toISOString().slice(0, 16).replace('T', ' ')} UTC, version ${version}, ${where}\n${text}`,
    )
    return [head, ...parts].join('\n\n')
  }

  private async read(): Promise<Crash[]> {
    const text = await readFile(this.file, 'utf8').catch(() => '')
    return text
      .split('\n')
      .flatMap((line) => {
        try {
          return crashSchema.safeParse(JSON.parse(line)).data ?? []
        } catch {
          return []
        }
      })
      .slice(-KEPT)
  }
}

/**
 * What went wrong and where in the code, without links, names and folders. Whatever stands in quotation
 * marks may be a title, so it is left out too.
 */
export function crashText(error: unknown): string {
  const text = error instanceof Error ? (error.stack ?? String(error)) : String(error)
  const lines = text.split('\n').map((line) => line.trim())
  const isFrame = (line: string) => /^at .*:\d+/.test(line)
  const first = lines.findIndex(isFrame)
  const message = lines.slice(0, first < 0 ? undefined : first).join(' ')
  const frames = lines.filter(isFrame).slice(0, MOST_FRAMES)
  return [hideNames(hidePrivateText(message)).slice(0, MOST_LETTERS), ...frames.map(placeOf)].join(
    '\n',
  )
}

const hideNames = (text: string): string =>
  text
    // A title in single ones can have an apostrophe, so everything up to the last one goes.
    .replace(/[a-z][a-z\d+.-]*:\/\/\S*/gi, '...')
    .replace(/"[^"]*"|“[^”]*”|`[^`]*`|‘.*’|(?<!\w)'.*'(?!\w)/g, '...')
    .replace(/(?:\b[a-z]:)?[\\/][^:*?"<>|\n]*/gi, '...')

/** The function, and only the last part of the file that has it. */
function placeOf(frame: string): string {
  const name = /^at (?:async )?([\w$.<> [\]]+) \(/.exec(frame)?.[1]
  const place = /([\w.-]+:\d+(?::\d+)?)\)?$/.exec(frame)?.[1]
  return `  ${[name, place].filter(Boolean).join(' ')}`
}
