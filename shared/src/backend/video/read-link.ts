import type { JobLog } from '@platform/job-log'
import { hasSignIn, type Site } from '@shared/facts/sites/sites'
import { repairedSince, type Programs } from '@shared/backend/engines/programs'
import { engineLine } from '@shared/backend/engines/version'
import { errorText } from '@shared/backend/common/error-text'
import type { BackendOptions } from '@shared/backend/options'
import { classifyFailure } from '@shared/backend/engines/classify-failure'
import type { DetailsResult, Post, ReadVideo } from './parse-details'
import { readDetails, type ReadDetailsRun } from './read-details'

export interface ReadLink {
  result: DetailsResult
  usedSession: boolean
}

interface ReadLinkRequest {
  url: string
  site: Site
  /** Leaves out the sign-in this time. */
  withoutSignIn?: boolean
  password?: string
  isPlanned?: boolean
  log: JobLog
  isWanted: () => boolean
  onRun: (run: ReadDetailsRun) => void
}

/** Reads one video, with the sign-in if there is one. Answers with nothing if it is not wanted. */
export async function readLink(
  {
    programs: loadPrograms,
    sessions,
    renewal,
  }: Pick<BackendOptions, 'programs' | 'sessions' | 'renewal'>,
  { url, site, withoutSignIn, password, isPlanned, log, isWanted, onRun }: ReadLinkRequest,
): Promise<ReadLink | undefined> {
  let usedSession = false
  let programs: Programs
  const failed = (error: unknown): ReadLink => {
    const output = errorText(error)
    log.write(output)
    return { usedSession, result: { status: 'failed', output } }
  }
  const patiently = async (cookieFile?: string) => {
    const answer = await twice(cookieFile)
    if (answer?.result.status === 'ok') renewal.noteWorked(site, programs)
    return answer
  }
  /** If a program was damaged meanwhile, it is repaired by now, and the video is read once more. */
  const twice = async (cookieFile?: string) => {
    // A program that is not there gives an error in place of an answer.
    const first = await read(cookieFile).catch(failed)
    if (first?.result.status !== 'failed') return first
    const repaired = await repairedSince(programs, first.result.output, loadPrograms)
    if (!repaired) {
      const another = await renewal.instead(site, first.result.output)
      if (!another) return first
      programs = await loadPrograms()
      log.write(`${engineLine(programs.ytDlp.version)}. The video is read again`)
      const second = await read(cookieFile).catch(failed)
      await another.ended(second?.result.status === 'ok')
      return second
    }
    log.write('A program of Grabmux was damaged. It is repaired, and the video is read again')
    programs = repaired
    return read(cookieFile)
  }
  const read = async (cookieFile?: string) => {
    // Another link may have arrived while the sign-in was being read.
    if (!isWanted()) return undefined
    usedSession = cookieFile !== undefined
    const run = readDetails(cookieFile ? signedIn(programs, cookieFile) : programs, url, {
      log,
      password,
      isPlanned,
    })
    onRun(run)
    const result = await run.result
    // The download itself comes from media servers that never see the sign-in.
    return cookieFile && result.status === 'ok'
      ? { usedSession, result: withoutCookies(result) }
      : { usedSession, result }
  }
  try {
    programs = await loadPrograms()
    if (!isWanted()) return undefined
    log.write(engineLine(programs.ytDlp.version))
    if (!hasSignIn(site)) return await patiently()
    const session = sessions.of(site)
    if (site === 'youtube' && !withoutSignIn) return await session.use(patiently)
    // What everyone can see is read as a guest. So the sign-in is sent only when the site asks for it,
    // and never for a video that the site calls private.
    const asGuest = await patiently()
    if (withoutSignIn || !asGuest || !asksForSignIn(asGuest.result)) return asGuest
    return await session.use(async (cookieFile) => {
      const answer = cookieFile ? await patiently(cookieFile) : asGuest
      return answer && answer.usedSession ? onlyPublic(answer) : answer
    })
  } catch (error) {
    return failed(error)
  }
}

const asksForSignIn = (result: DetailsResult): boolean =>
  result.status === 'failed' && /^(sign-in|age-check)$/.test(classifyFailure(result.output))

/** say-public.ts makes yt-dlp add what the site says about this. */
function onlyPublic(answer: ReadLink): ReadLink {
  const { result } = answer
  if (result.status !== 'ok' || result.isPublic) return answer
  return { ...answer, result: { status: 'not-supported', reason: 'not-public' } }
}

const signedIn = (programs: Programs, cookieFile: string): Programs => {
  const { leadingArgs = [], ...ytDlp } = programs.ytDlp
  return {
    ...programs,
    ytDlp: { ...ytDlp, leadingArgs: [...leadingArgs, '--cookies', cookieFile] },
  }
}

function withoutCookies<Read extends ReadVideo & { post?: Post }>(read: Read): Read {
  const { infoJson, post } = read
  const clean = JSON.stringify(
    JSON.parse(infoJson, (key, value: unknown) => (key === 'cookies' ? undefined : value)),
  )
  const videos = post?.videos.map(withoutCookies<ReadVideo>)
  return { ...read, infoJson: clean, ...(post && videos && { post: { ...post, videos } }) }
}
