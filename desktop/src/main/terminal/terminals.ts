import { setTimeout as sleep } from 'node:timers/promises'
import { APP_NAME } from '@shared/app-info'
import type { Outside } from '../outside/outside'
import { Terminal } from './connection'
import { toJson } from './plain'
import { saveFor, SAVED, WRONG } from './save'
import { HELP, readTyped } from './typed'

interface Host {
  version: string
  hasWindow: () => boolean
  /** Ends Grabmux. Only when there is no window. */
  quit: () => void
}

/** Answers every terminal in which somebody types grabmux. */
export class Terminals {
  private open = 0

  constructor(
    /** What is being saved for them. */
    readonly outside: Outside,
    private readonly host: Host,
  ) {}

  /** Without a window, Grabmux ends when the last one is answered. */
  async answer(id: string): Promise<void> {
    this.open++
    try {
      const terminal = await Terminal.open(id)
      await terminal.end(await this.run(terminal))
    } catch {
      // It was closed before it said anything, or another Grabmux answers it.
    } finally {
      this.open--
    }
    // Something else may be running, like the recording of a stream that the user has planned.
    while (this.outside.around.backend.isDownloading) await sleep(500)
    if (this.open === 0 && !this.host.hasWindow()) this.host.quit()
  }

  private async run(terminal: Terminal): Promise<number> {
    const { outside, host } = this
    const command = readTyped(terminal.typed, outside.around.settings.get().presets)
    switch (command.name) {
      case 'help':
        terminal.print(HELP)
        return SAVED
      case 'version':
        terminal.print(`${APP_NAME} ${host.version}`)
        return SAVED
      case 'wrong': {
        const { message, isJson } = command
        if (isJson) terminal.print(toJson({ ok: false, videos: [], problem: 'wrong-use', message }))
        terminal.say(`${message}\n"grabmux --help" explains everything.`)
        return WRONG
      }
      case 'save':
        return saveFor(terminal, outside, command)
    }
  }
}
