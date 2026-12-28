import { readFile, stat } from 'node:fs/promises'
import { basename } from 'node:path'
import {
  decodeText,
  MAX_LINK_FILE,
  NOT_READ,
  readLinkFile,
  TOO_LARGE,
} from '@shared/facts/saved/link-file'
import { isAboutDevice, type FailureKind } from '@shared/facts/problems/failures'
import type { SeveralLinks } from '@shared/facts/sites/video-link'
import type { Outside } from '../outside/outside'
import type { SaveResult, Wish } from '../outside/outside-save'
import { plain, toJson } from '../outside/plain'
import type { Terminal } from './connection'
import { refuse, SAVED, type Failed } from './refuse'
import { saveOne } from './save'

/** Then it would be the same for every other link too. */
const endsAll = (kind: string): boolean =>
  /^(notice|folder-)/.test(kind) || isAboutDevice(kind as FailureKind)

/** Saves the links of a text file, one after the other, and says of each what became of it. */
export async function saveListFor(
  terminal: Terminal,
  outside: Outside,
  { file, wish, isJson }: { file: string; wish: Omit<Wish, 'link'>; isJson: boolean },
): Promise<number> {
  const list = await readList(file)
  if (typeof list === 'string')
    return refuse(terminal, { kind: 'wrong-file', message: list }, { isJson })
  const saved: SaveResult['saved'] = []
  const failed: Failed[] = []
  const fail = (link: string, problem: string, message: string) => {
    failed.push({ link, problem, message })
    terminal.say(plain(`${link}: ${message}`))
  }
  for (const { text, message } of list.refused) fail(text, 'wrong-link', message)
  for (const [place, link] of list.links.entries()) {
    terminal.showProgress(`Reading video ${place + 1} of ${list.links.length}`)
    const result = await saveOne(terminal, outside, { ...wish, link }, isJson)
    saved.push(...result.saved)
    const { problem } = result
    if (!problem) continue
    if (terminal.closed.aborted || endsAll(problem.kind)) {
      const { kind, message } = problem
      const rest = list.links.slice(place)
      failed.push(...rest.map((link) => ({ link, problem: kind, message })))
      return refuse(terminal, problem, { isJson, saved, failed })
    }
    fail(link, problem.kind, problem.message)
  }
  if (failed.length === 0) {
    if (isJson) terminal.print(toJson({ ok: true, videos: saved, failed }))
    return SAVED
  }
  const all = list.links.length + list.refused.length
  const message = `${failed.length} of ${all} links ${failed.length === 1 ? 'was' : 'were'} not saved.`
  return refuse(terminal, { kind: 'some-failed', message }, { isJson, saved, failed })
}

/** Answers with a sentence if it is no list of links. */
async function readList(file: string): Promise<SeveralLinks | string> {
  try {
    if ((await stat(file)).size > MAX_LINK_FILE) return TOO_LARGE
    return readLinkFile(basename(file), decodeText(await readFile(file)))
  } catch {
    return NOT_READ
  }
}
