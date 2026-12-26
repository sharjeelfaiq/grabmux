import { amountText, progressText } from '@shared/ui/progress-text'
import type { Outside } from '../outside/outside'
import type { OutsideSave, SaveResult, Wish } from '../outside/outside-save'
import type { Terminal } from './connection'
import { plain, toJson } from './plain'

export const SAVED = 0
export const NOT_SAVED = 1
export const WRONG = 2
/** What programs answer after Ctrl+C. */
export const STOPPED = 130

/** Saves one link and tells the terminal about it. Answers with the number for its end. */
export async function saveFor(
  terminal: Terminal,
  outside: Outside,
  { wish, isJson }: { wish: Wish; isJson: boolean },
): Promise<number> {
  terminal.showProgress('Reading the video')
  let title: string | undefined
  const save = outside.save(wish, (now) => {
    if (now.title !== title && now.title !== undefined) terminal.say(plain(now.title))
    title = now.title
    terminal.showProgress(progressOf(now))
  })
  const stop = () => void save.stop()
  if (terminal.closed.aborted) stop()
  terminal.closed.addEventListener('abort', stop, { once: true })
  const result = await save.done
  terminal.closed.removeEventListener('abort', stop)

  if (isJson) terminal.print(toJson(answerOf(result)))
  else for (const { file } of result.saved) terminal.print(file)
  if (save.note) terminal.say(save.note)
  for (const note of result.saved.flatMap(({ notes }) => notes)) terminal.say(note)
  if (!result.problem) return SAVED
  terminal.say(plain(result.problem.message))
  return result.problem.kind === 'stopped' && terminal.closed.aborted ? STOPPED : NOT_SAVED
}

const progressOf = ({ progress, waitsFor }: OutsideSave): string =>
  waitsFor ?? (progress ? `${amountText(progress)}  ${progressText(progress)}` : 'Starting')

const answerOf = ({ saved, problem }: SaveResult) => ({
  ok: !problem,
  videos: saved,
  ...(problem && { problem: problem.kind, message: problem.message }),
})
