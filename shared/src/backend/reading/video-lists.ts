import type { ListEntry, ListPart, ListReply, RequestInput } from '@shared/api'
import { readListLink } from '@shared/list-link'
import { engineLine } from '../engines/version'
import { errorText } from '../error-text'
import type { Logs } from '../logs'
import type { BackendOptions } from '../options'
import { classifyFailure } from '../video/classify-failure'
import { readList, type ListFacts } from '../video/read-list'

/** As many as YouTube tells at once. */
const PART = 100

/** For a wrong name YouTube has no words of its own. */
const NOT_SHOWN =
  /playlist does not exist|playlist type is unviewable|playlist is private|HTTP Error 40[04]\b/i

/** One list that is read, or was read to its end. */
class OpenList {
  facts: ListFacts | undefined
  readonly entries: ListEntry[] = []
  isComplete = false
  /** Why it was not read to its end. */
  problem: string | undefined
  isClosed = false
  stop: () => Promise<void> = () => Promise.resolve()
  private waiting: (() => void)[] = []

  /** Something new is known. */
  tell(): void {
    const { waiting } = this
    this.waiting = []
    for (const goOn of waiting) goOn()
  }

  /** The videos after so many, as soon as there are enough of them. */
  async after(from: number): Promise<ListPart> {
    while (!this.isComplete && !this.isClosed && this.entries.length < from + PART) {
      await new Promise<void>((done) => this.waiting.push(done))
    }
    const { entries, isComplete, isClosed, problem } = this
    return {
      entries: isClosed ? [] : entries.slice(from),
      isComplete: isComplete || isClosed,
      isCutOff: problem !== undefined,
    }
  }
}

/** Reads the lists that the page shows, one at a time and always as a guest. */
export class VideoLists {
  private current: OpenList | undefined

  constructor(
    private readonly options: Pick<BackendOptions, 'programs'>,
    private readonly logs: Logs,
    private readonly closing: AbortSignal,
  ) {}

  async open({ link }: RequestInput<'list:open'>): Promise<ListReply> {
    const asked = readListLink(link)
    const list = asked && new OpenList()
    // From here on, closing means this one.
    await this.change(list)
    if (!asked || !list) {
      return { status: 'rejected', message: 'This is not the link of a playlist.' }
    }
    if (list.isClosed) return { status: 'replaced' }
    const log = this.logs.open(asked.id)
    void this.read(list, asked.url, log)
      .catch((error: unknown) => (list.problem = errorText(error)))
      .finally(() => {
        list.isComplete = true
        list.tell()
        log.close()
      })
    const part = await list.after(0)
    if (list.isClosed) return { status: 'replaced' }
    const { facts, problem } = list
    if (facts) return { status: 'ok', ...facts, ...part }
    if (problem && NOT_SHOWN.test(problem)) {
      const message = 'YouTube does not show this playlist. It is private, or the link is wrong.'
      return { status: 'rejected', message }
    }
    const kind = classifyFailure(problem ?? '')
    return { status: 'failed', failure: await this.logs.failure(kind, log, asked.id) }
  }

  more({ from }: RequestInput<'list:more'>): Promise<ListPart> {
    const nothing = { entries: [], isComplete: true, isCutOff: false }
    return this.current?.after(from) ?? Promise.resolve(nothing)
  }

  async close(): Promise<null> {
    await this.change(undefined)
    return null
  }

  /** Stops the open list, and puts another in its place. */
  private async change(next: OpenList | undefined): Promise<void> {
    const { current } = this
    this.current = next
    if (!current) return
    current.isClosed = true
    current.tell()
    await current.stop()
  }

  private async read(list: OpenList, url: string, log: ReturnType<Logs['open']>): Promise<void> {
    const programs = await this.options.programs()
    if (list.isClosed || this.closing.aborted) return
    log.write(engineLine(programs.ytDlp.version))
    const run = readList(programs, url, log, {
      onFacts: (facts) => (list.facts = facts),
      onEntry: (entry) => {
        list.entries.push(entry)
        if (list.entries.length % PART === 0) list.tell()
      },
    })
    list.stop = run.stop
    list.problem = (await run.finished)?.output
  }
}
