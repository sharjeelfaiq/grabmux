import { AUTOMATIC_NOTE } from '@shared/ui/subtitle-choices'
import type { Outside } from '../outside/outside'
import { textOutside } from '../outside/text-outside'
import type { Terminal } from './connection'
import { plain, toJson } from './plain'
import { NOT_SAVED, SAVED, STOPPED } from './save'

interface TextCommand {
  link: string
  language?: string | undefined
  mayTryUntested: boolean
  isJson: boolean
}

/** Prints what is said in a video, and saves nothing. */
export async function textFor(
  terminal: Terminal,
  { around }: Outside,
  { isJson, ...wish }: TextCommand,
): Promise<number> {
  terminal.showProgress('Reading the text')
  const read = await textOutside(around, wish, terminal.closed)
  if (!read.ok) {
    const { kind, message } = read.problem
    if (isJson) terminal.print(toJson({ ok: false, videos: [], problem: kind, message }))
    terminal.say(plain(message))
    return terminal.closed.aborted ? STOPPED : NOT_SAVED
  }
  const { text } = read
  if (isJson) terminal.print(toJson({ ok: true, videos: [text] }))
  else terminal.print(text.paragraphs.map(({ text }) => plain(text)).join('\n\n'))
  if (text.isAutomatic) terminal.say(AUTOMATIC_NOTE)
  return SAVED
}
