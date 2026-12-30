import type { ListEntry, RequestInput, SearchReply } from '@shared/api'
import { earlierBotCheck } from '@shared/backend/sign-in/bot-checks'
import { engineLine } from '@shared/backend/engines/version'
import type { Logs } from '@shared/backend/problems/logs'
import type { BackendOptions } from '@shared/backend/options'
import type { RunningProgram } from '@shared/backend/common/running'
import { classifyFailure } from '@shared/backend/engines/classify-failure'
import { readList } from '@shared/backend/lists/read-list'
import { refusedAsGuest } from '@shared/backend/lists/list-answers'

/** As many as YouTube tells at once. */
const PAGE = 20

export const addressOf = (words: string): string =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(words).replace(/'/g, '%27')}`

/** Searches YouTube for the user, always as a guest. The words are kept nowhere, also not in the log. */
export class Search {
  private stopSearch: RunningProgram['stop'] = () => Promise.resolve()

  constructor(
    private readonly options: Pick<BackendOptions, 'programs' | 'settings'>,
    private readonly logs: Logs,
    private readonly closing: AbortSignal,
  ) {}

  async start({ words, from }: RequestInput<'search:start'>): Promise<SearchReply> {
    const earlier = earlierBotCheck(this.options, 'youtube')
    if (earlier) return refusedAsGuest(earlier)
    await this.stop()
    const programs = await this.options.programs()
    if (this.closing.aborted) return { status: 'replaced' }
    const log = this.logs.open('search', words)
    log.write(engineLine(programs.ytDlp.version))
    const entries: ListEntry[] = []
    const reader = { onFacts: () => undefined, onEntry: (entry: ListEntry) => entries.push(entry) }
    const run = readList(programs, addressOf(words), log, reader, `${from + 1}:${from + PAGE}`)
    let isStopped = false
    this.stopSearch = () => {
      isStopped = true
      return run.stop()
    }
    try {
      const problem = (await run.finished)?.output
      if (isStopped) return { status: 'replaced' }
      if (problem === undefined || entries.length > 0) return { status: 'ok', entries }
      return refusedAsGuest(await this.logs.failure(classifyFailure(problem), log, 'search'))
    } finally {
      log.close()
    }
  }

  async stop(): Promise<null> {
    await this.stopSearch()
    return null
  }
}
