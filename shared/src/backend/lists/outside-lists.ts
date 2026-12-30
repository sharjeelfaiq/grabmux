import type { ListEntry } from '@shared/api'
import type { Failure } from '@shared/facts/problems/failures'
import { readListLink, tabIn, tabLink, type ListLink } from '@shared/facts/lists/list-link'
import { siteOf } from '@shared/facts/sites/sites'
import { classifyFailure } from '@shared/backend/engines/classify-failure'
import { engineLine } from '@shared/backend/engines/version'
import type { BackendOptions } from '@shared/backend/options'
import type { Logs } from '@shared/backend/problems/logs'
import { addressOf } from '@shared/backend/search/search'
import { earlierBotCheck } from '@shared/backend/sign-in/bot-checks'
import { asGuest, lacksTab, namesOf, whyNotShown } from './list-answers'
import { readList, type ListFacts } from './read-list'

type Found =
  | { ok: true; name: string; entries: ListEntry[] }
  | { ok: false; failure: Failure }
  | { ok: false; message: string }

interface Wanted {
  /** Names the log and the site. */
  id: string
  address: string
  /** The words of a search are kept nowhere, also not in the log. */
  words?: string
  most: number
  signal: AbortSignal
  nameOf: (facts: ListFacts) => string
  /** Says in words why a list is not shown, if this is the reason. */
  explain?: (problem: string) => string | undefined
}

/** Videos that cannot be saved are left out, and these take their places. */
const SPARE = 10
const NO_PART = 'This channel has no videos.'

const refuse = (message: string) => ({ ok: false as const, message })

/**
 * Searches YouTube and reads the beginning of lists for someone who does not use the window. Always as
 * a guest, and beside what the window shows.
 */
export class OutsideLists {
  constructor(
    private readonly options: Pick<BackendOptions, 'programs' | 'settings'>,
    private readonly logs: Logs,
    private readonly closing: AbortSignal,
  ) {}

  search(words: string, most: number, signal: AbortSignal): Promise<Found> {
    const address = addressOf(words)
    return this.read({ id: 'search', address, words, most, signal, nameOf: () => words })
  }

  /** A channel begins with its newest video. Other lists have an order of their own. */
  async open(link: string, most: number, signal: AbortSignal): Promise<Found> {
    const asked = readListLink(link)
    if (!asked) return refuse('This is not the link of a channel or a playlist.')
    for (const address of addressesOf(asked)) {
      const found = await this.read({
        ...{ id: asked.id, address, most, signal },
        nameOf: (facts) => namesOf(asked, facts).title,
        explain: (problem) => (lacksTab(problem) ? NO_PART : whyNotShown(asked, problem)),
      })
      if (!('message' in found) || found.message !== NO_PART) return found
    }
    return refuse(NO_PART)
  }

  private async read(wanted: Wanted): Promise<Found> {
    const { id, address, words, most, signal, nameOf, explain } = wanted
    const earlier = earlierBotCheck(this.options, siteOf(id))
    if (earlier) return { ok: false, failure: asGuest(earlier) }
    const programs = await this.options.programs()
    const endings = [signal, this.closing]
    const isStopped = () => endings.some(({ aborted }) => aborted)
    if (isStopped()) return refuse('Stopped.')
    const log = this.logs.open(id, words)
    log.write(engineLine(programs.ytDlp.version))
    let name = ''
    const entries: ListEntry[] = []
    const run = readList(
      programs,
      address,
      log,
      {
        onFacts: (facts) => (name = nameOf(facts)),
        onEntry: (entry) => {
          if (!entry.problem && !entry.list) entries.push(entry)
        },
      },
      `1:${most + SPARE}`,
    )
    const stop = () => void run.stop()
    for (const one of endings) one.addEventListener('abort', stop, { once: true })
    try {
      const problem = (await run.finished)?.output
      if (isStopped()) return refuse('The site did not answer in time.')
      if (problem === undefined || entries.length > 0) {
        return { ok: true, name, entries: entries.slice(0, most) }
      }
      const message = explain?.(problem)
      if (message) return refuse(message)
      return {
        ok: false,
        failure: asGuest(await this.logs.failure(classifyFailure(problem), log, id)),
      }
    } finally {
      for (const one of endings) one.removeEventListener('abort', stop)
      log.close()
    }
  }
}

/** Many channels have only Shorts or streams. Without any part, yt-dlp still knows an artist's uploads. */
function addressesOf(asked: ListLink): string[] {
  if (asked.kind !== 'channel') return [asked.url]
  const wanted = tabIn(asked)
  const tabs = new Set([
    ...(wanted && wanted !== 'playlists' ? [wanted] : []),
    ...(['videos', 'shorts', 'streams'] as const),
  ])
  return [...[...tabs].map((tab) => tabLink(asked, tab)), tabLink(asked)]
}
