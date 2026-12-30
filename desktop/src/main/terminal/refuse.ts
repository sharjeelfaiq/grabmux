import type { Problem } from '../outside/read-outside'
import type { SaveResult } from '../outside/outside-save'
import type { Terminal } from './connection'
import { plain, toJson } from '../outside/plain'

export const SAVED = 0
const NOT_SAVED = 1
export const WRONG = 2
/** What programs answer after Ctrl+C. */
const STOPPED = 130

const TOO_LATE: Problem = {
  kind: 'too-long',
  message: 'It took longer than --timeout allows, so Grabmux has stopped it.',
}

/** One link of several. */
export interface Failed {
  link: string
  problem: string
  message: string
}

/** Says why something did not work, in one line for programs. Answers with the number for the end. */
export function refuse(
  terminal: Terminal,
  problem: Problem,
  {
    isJson,
    saved = [],
    failed,
  }: { isJson: boolean; saved?: SaveResult['saved']; failed?: Failed[] },
): number {
  const isStopped = problem.kind === 'stopped' && terminal.closed.aborted
  const { kind, message } = isStopped && terminal.isTooLate ? TOO_LATE : problem
  if (isJson) {
    const videos = { videos: saved, ...(failed && { failed }) }
    terminal.print(toJson({ ok: false, ...videos, problem: kind, message }))
  }
  terminal.say(plain(message))
  return isStopped && !terminal.isTooLate ? STOPPED : NOT_SAVED
}
