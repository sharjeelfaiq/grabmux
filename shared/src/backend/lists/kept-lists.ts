import type { KeptList, ListEntry, ListReply, LookReply, RequestInput } from '@shared/api'
import type { Failure } from '@shared/facts/problems/failures'
import { isByDate, readListLink, type ListLink } from '@shared/facts/lists/list-link'
import { siteOf } from '@shared/facts/sites/sites'
import { earlierBotCheck } from '@shared/backend/sign-in/bot-checks'
import { engineLine } from '@shared/backend/engines/version'
import type { Logs } from '@shared/backend/problems/logs'
import type { BackendOptions } from '@shared/backend/options'
import type { RunningProgram } from '@shared/backend/common/running'
import { classifyFailure } from '@shared/backend/downloads/classify-failure'
import { readList, type ListFacts } from './read-list'
import { asGuest, isNotShown, lacksTab, namesOf } from './list-answers'

/**
 * After so many known videos in a row, the older ones are known too. One alone is not enough: a
 * site can put an old video first, and a new one can come between two others.
 */
const ENOUGH_KNOWN = 5

/** A playlist can get a new video at any place, so it is read to its end. */
const hasNewestFirst = ({ kind, id }: ListLink): boolean =>
  isByDate(kind) || id.startsWith('playlist:UU')

const GONE: ListReply = { status: 'rejected', message: 'You do not keep this list any more.' }

/** The list that is shown now. */
export interface ShownList {
  link: string
  title: string
  entries: readonly ListEntry[]
}

/** Looks for new videos in the lists that the user keeps. followed-lists.ts decides when. */
export class KeptLists {
  /** Ends the look that is running. */
  private stopLook: RunningProgram['stop'] = () => Promise.resolve()

  constructor(
    private readonly options: Pick<BackendOptions, 'programs' | 'settings' | 'kept' | 'pictures'>,
    private readonly logs: Logs,
    private readonly shown: () => ShownList | undefined,
    private readonly closing: AbortSignal,
  ) {}

  list(): KeptList[] {
    return this.options.kept.list()
  }

  add({ link, quality }: RequestInput<'kept:add'>): KeptList[] {
    const shown = this.shown()
    if (!shown || shown.link !== link) throw new Error('This list is not open.')
    const known = shown.entries.filter(({ problem }) => !problem).map(({ id }) => id)
    this.options.kept.add({ link, title: shown.title, quality }, known)
    return this.list()
  }

  change(wish: Omit<RequestInput<'kept:change'>, 'follow'>): KeptList[] {
    this.options.kept.change(wish)
    return this.list()
  }

  remove({ id }: RequestInput<'kept:remove'>): KeptList[] {
    this.options.kept.remove(id)
    return this.list()
  }

  skip({ id, videoIds }: RequestInput<'kept:skip'>): KeptList[] {
    this.options.kept.skip(id, videoIds)
    return this.list()
  }

  show({ id }: RequestInput<'kept:show'>): ListReply {
    const list = this.list().find((one) => one.id === id)
    const findings = this.options.kept.findings(id)
    if (!list || !findings) return GONE
    const { found: entries } = findings
    return {
      status: 'ok',
      title: list.title,
      owner: null,
      count: entries.length,
      entries,
      isComplete: true,
      isCutOff: false,
    }
  }

  async look({ id }: RequestInput<'kept:look'>): Promise<LookReply> {
    const list = this.list().find((one) => one.id === id)
    const asked = readListLink(list?.link ?? '')
    const failure = asked ? await this.read(id, asked) : null
    return { lists: this.list(), failure }
  }

  async stop(): Promise<null> {
    await this.stopLook()
    return null
  }

  /** Answers with why the list could not be read. */
  private async read(id: number, asked: ListLink): Promise<Failure | null> {
    const earlier = earlierBotCheck(this.options, siteOf(asked.id))
    if (earlier) return asGuest(earlier)
    await this.stop()
    const { kept } = this.options
    const before = kept.findings(id)
    const programs = await this.options.programs()
    if (!before || this.closing.aborted) return null

    const known = new Set(before.known)
    const taken = new Set(before.taken)
    const found = new Map<string, ListEntry>()
    let facts: ListFacts | undefined
    let inARow = 0
    let isEnough = false
    let isStopped = false

    const log = this.logs.open(asked.id)
    log.write(engineLine(programs.ytDlp.version))
    const run = readList(programs, asked.url, log, {
      onFacts: (read) => (facts = read),
      onEntry: (entry, picture) => {
        // One that cannot be saved now may be possible later.
        if (isEnough || entry.problem || entry.list) return
        if (known.has(entry.id)) {
          isEnough = ++inARow === ENOUGH_KNOWN && hasNewestFirst(asked)
          if (isEnough) void run.stop()
        } else if (before.saved.has(entry.id)) taken.add(entry.id)
        else if (!taken.has(entry.id)) {
          inARow = 0
          found.set(entry.id, entry)
          this.options.pictures.know({ id: entry.id, thumbnailUrl: picture })
        }
      },
    })
    this.stopLook = () => {
      isStopped = true
      return run.stop()
    }
    try {
      const problem = (await run.finished)?.output
      if (isStopped) return null
      if (isEnough || (problem === undefined && facts)) {
        const { title } = facts ? namesOf(asked, facts) : { title: '' }
        kept.setFindings(id, title, {
          known: before.known,
          taken: [...taken],
          found: [...found.values()],
        })
        return null
      }
      if (problem !== undefined && (isNotShown(problem) || lacksTab(problem))) {
        kept.setGone(id)
        return null
      }
      return asGuest(await this.logs.failure(classifyFailure(problem ?? ''), log, asked.id))
    } finally {
      this.stopLook = () => Promise.resolve()
      log.close()
    }
  }
}
