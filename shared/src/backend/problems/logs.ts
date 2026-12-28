import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import type { RequestInput } from '@shared/api'
import type { Failure, FailureKind } from '@shared/facts/problems/failures'
import { isUntested, siteOf } from '@shared/facts/sites/sites'
import type { JobLog } from '@platform/job-log'
import { SYSTEM } from '@platform/system'
import { noteBotCheck } from '@shared/backend/sign-in/bot-checks'
import { BrokenProgram } from '@shared/backend/engines/programs'
import { LogFiles } from './log-files'
import type { BackendOptions } from '@shared/backend/options'

type LogOptions = Pick<
  BackendOptions,
  'logFolder' | 'programs' | 'updates' | 'openFile' | 'writeClipboard' | 'settings' | 'sessions'
>

/** Makes the logs, and names them in failures. */
export class Logs {
  /** Where each log is that a failure named. */
  private readonly named = new Map<string, string>()
  private readonly files: LogFiles

  constructor(
    private readonly options: LogOptions,
    /** Where the log of an earlier failure is, if the history has it. */
    private readonly earlier: (log: string) => string | undefined = () => undefined,
  ) {
    this.files = new LogFiles(options.logFolder)
  }

  /** The words of a search are left out of its log. */
  open(name: string, words?: string): JobLog {
    // Such a video is named after its whole address.
    const plain = isUntested(name) ? siteOf(name) : name
    return this.files.open(plain.replace(/[^\w-]+/g, '_').slice(0, 60), words)
  }

  /** Everything that is read or saved has a log until its end. */
  get running(): number {
    return this.files.openNow
  }

  /** The window gets a name for the log. Where it is stays here. */
  async failure(kind: FailureKind, log: JobLog, videoId: string): Promise<Failure> {
    const site = siteOf(videoId)
    const name = basename(log.path)
    this.named.set(name, log.path)
    if (kind === 'engine') return { kind, site, log: name, program: await this.broken() }
    if (kind !== 'extraction' && kind !== 'bot-check') return { kind, site, log: name }
    // A preview has repairs for changed sites. It does not help with the bot check.
    const engineUpdate = await this.options.updates.lookForFix(kind === 'extraction')
    const failure = { kind, site, log: name, engineUpdate }
    return kind === 'bot-check' ? noteBotCheck(this.options, failure) : failure
  }

  /** Which program Grabmux could not repair, if it is one of its own. */
  private broken(): Promise<string | undefined> {
    return this.options.programs().then(
      () => undefined,
      (error: unknown) => (error instanceof BrokenProgram ? error.program : undefined),
    )
  }

  /** Answers with a problem or null. */
  async show({ log, action }: RequestInput<'log:show'>): Promise<string | null> {
    const file = this.named.get(log) ?? this.earlier(log)
    const text = file && (await readFile(file, 'utf8').catch(() => undefined))
    if (!file || text === undefined) return 'The log was moved or deleted.'
    if (action === 'copy') {
      await this.options.writeClipboard(text)
      return null
    }
    return (await this.options.openFile(file)) ? `${SYSTEM} could not open the log. Copy it.` : null
  }
}
