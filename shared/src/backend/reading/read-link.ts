import type { JobLog } from '@platform/job-log'
import type { Programs } from '../engines/programs'
import { engineLine } from '../engines/version'
import { errorText } from '../error-text'
import type { BackendOptions } from '../options'
import type { DetailsResult } from '../video/parse-details'
import { readDetails, type ReadDetailsRun } from '../video/read-details'

export interface ReadLink {
  result: DetailsResult
  usedSession: boolean
}

interface ReadLinkRequest {
  url: string
  /** Leaves out the sign-in this time. */
  withoutSignIn?: boolean
  log: JobLog
  isWanted: () => boolean
  onRun: (run: ReadDetailsRun) => void
}

/** Reads one video, with the sign-in if there is one. Answers with nothing if it is not wanted. */
export async function readLink(
  { programs: loadPrograms, session }: Pick<BackendOptions, 'programs' | 'session'>,
  { url, withoutSignIn, log, isWanted, onRun }: ReadLinkRequest,
): Promise<ReadLink | undefined> {
  let usedSession = false
  try {
    const programs = await loadPrograms()
    if (!isWanted()) return undefined
    log.write(engineLine(programs.ytDlp.version))
    const read = async (cookieFile?: string) => {
      // Another link may have arrived while the sign-in was being read.
      if (!isWanted()) return undefined
      usedSession = cookieFile !== undefined
      const run = readDetails(cookieFile ? signedIn(programs, cookieFile) : programs, url, log)
      onRun(run)
      const result = await run.result
      // The download itself comes from media servers that never see the sign-in.
      return cookieFile && result.status === 'ok'
        ? { usedSession, result: { ...result, infoJson: withoutCookies(result.infoJson) } }
        : { usedSession, result }
    }
    return await (withoutSignIn ? read() : session.use(read))
  } catch (error) {
    const output = errorText(error)
    log.write(output)
    return { usedSession, result: { status: 'failed', output } }
  }
}

const signedIn = (programs: Programs, cookieFile: string): Programs => {
  const { leadingArgs = [], ...ytDlp } = programs.ytDlp
  return {
    ...programs,
    ytDlp: { ...ytDlp, leadingArgs: [...leadingArgs, '--cookies', cookieFile] },
  }
}

const withoutCookies = (infoJson: string): string =>
  JSON.stringify(
    JSON.parse(infoJson, (key, value: unknown) => (key === 'cookies' ? undefined : value)),
  )
