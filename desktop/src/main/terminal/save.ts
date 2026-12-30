import { amountText, progressText } from '@shared/ui/downloads/progress-text'
import type { Outside } from '../outside/outside'
import type { OutsideSave, SaveResult, Wish } from '../outside/outside-save'
import type { Terminal } from './connection'
import { plain, toJson } from '../outside/plain'
import { refuse, SAVED } from './refuse'

/** Saves one link and tells the terminal about it. Answers with the number for its end. */
export async function saveFor(
  terminal: Terminal,
  outside: Outside,
  { wish, isJson }: { wish: Wish; isJson: boolean },
): Promise<number> {
  terminal.showProgress('Reading the video')
  const { saved, problem } = await saveOne(terminal, outside, wish, isJson)
  if (isJson && !problem) terminal.print(toJson({ ok: true, videos: saved }))
  return problem ? refuse(terminal, problem, { isJson, saved }) : SAVED
}

/** The same without the end, because more links can follow. */
export async function saveOne(
  terminal: Terminal,
  outside: Outside,
  wish: Wish,
  isJson: boolean,
): Promise<SaveResult> {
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

  const { saved } = result
  if (!isJson) for (const { file } of saved) terminal.print(file)
  if (save.note) terminal.say(save.note)
  for (const note of saved.flatMap(({ notes }) => notes)) terminal.say(note)
  return result
}

const progressOf = ({ progress, waitsFor }: OutsideSave): string =>
  waitsFor ?? (progress ? `${amountText(progress)}  ${progressText(progress)}` : 'Starting')
