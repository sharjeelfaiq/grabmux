import { setTimeout as sleep } from 'node:timers/promises'
import { APP_NAME } from '@shared/app-info'
import { errorText } from '@shared/backend/common/error-text'
import { AiLists } from '../ai/ai-lists'
import { AiRules } from '../ai/ai-rules'
import { AiSaved } from '../ai/ai-saved'
import { AiSaves } from '../ai/ai-saves'
import { AiTexts } from '../ai/ai-texts'
import type { Ai } from '../ai/serve-ai'
import type { Outside } from '../outside/outside'
import { Terminal } from './connection'
import { findFor } from './find'
import { infoFor } from './info'
import { toJson } from '../outside/plain'
import { refuse, SAVED, WRONG } from './refuse'
import { saveFor } from './save'
import { saveListFor } from './save-list'
import { textFor } from './text'
import { HELP, isForPrograms, readTyped } from './typed'

interface Host {
  version: string
  hasWindow: () => boolean
  /** Ends Grabmux. Only when there is no window. */
  quit: () => void
}

/** Grabmux cannot start. Whoever typed something hears it at once, and nobody has to press a button. */
export async function refuseTerminal(id: string, message: string): Promise<void> {
  const terminal = await Terminal.open(id)
  const isJson = isForPrograms(terminal.typed.args)
  await terminal.end(refuse(terminal, { kind: 'cannot-start', message }, { isJson }))
}

/** Answers every terminal in which somebody types grabmux. */
export class Terminals {
  private open = 0
  /** One for all AI apps, so that the limits count for them together. */
  private readonly ai: Ai

  constructor(
    /** What is being saved for them. */
    readonly outside: Outside,
    private readonly host: Host,
  ) {
    const rules = new AiRules(outside.around.settings)
    this.ai = {
      rules,
      lists: new AiLists(outside, rules),
      saved: new AiSaved(outside, rules),
      saves: new AiSaves(outside, rules),
      texts: new AiTexts(outside, rules),
    }
  }

  /** For the page, which shows it in Settings. */
  readonly aiSaves = {
    running: () => this.ai.saves.running.length,
    stop: async () => {
      this.ai.rules.stop()
      await this.ai.saves.stopAll()
    },
  }

  /** Without a window, Grabmux ends when the last one is answered. */
  async answer(id: string): Promise<void> {
    this.open++
    try {
      const terminal = await Terminal.open(id)
      await terminal.end(await this.tryTo(terminal))
    } catch {
      // It was closed before it said anything, or another Grabmux answers it.
    } finally {
      this.open--
    }
    // An AI app may have gone before its videos were saved, and the user may have planned a recording.
    // The text of what was saved may still be on its way.
    const { outside } = this
    const { backend } = outside.around
    while (outside.isSaving || backend.isDownloading || backend.keeping.isBusy) await sleep(500)
    if (this.open === 0 && !this.host.hasWindow()) this.host.quit()
  }

  /** An error in Grabmux is an answer too. Otherwise the terminal would wait for ever. */
  private tryTo(terminal: Terminal): Promise<number> {
    return this.run(terminal).catch((error: unknown) => {
      void this.outside.around.backend['crash:note']({ text: errorText(error) })
      const message = 'Something went wrong in Grabmux. Try it again.'
      return refuse(
        terminal,
        { kind: 'unknown', message },
        { isJson: isForPrograms(terminal.typed.args) },
      )
    })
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
      case 'mcp': {
        // Loaded only here, because most people never need it.
        const { serveAi } = await import('../ai/serve-ai')
        await serveAi(terminal, this.ai, host.version)
        return SAVED
      }
      case 'wrong': {
        const { message, isJson } = command
        if (isJson) terminal.print(toJson({ ok: false, videos: [], problem: 'wrong-use', message }))
        terminal.say(`${message}\n"grabmux --help" explains everything.`)
        return WRONG
      }
      case 'info':
        return infoFor(terminal, outside, command)
      case 'text':
        return textFor(terminal, outside, command)
      case 'find':
        return findFor(terminal, outside, command)
      case 'save':
        return saveFor(terminal, outside, command)
      case 'save-list':
        return saveListFor(terminal, outside, command)
    }
  }
}
