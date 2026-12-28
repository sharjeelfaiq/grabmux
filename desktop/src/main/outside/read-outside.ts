import { failureInWords, type Failure } from '@shared/facts/problems/failures'
import { readListLink } from '@shared/facts/lists/list-link'
import { isStory, isUntested } from '@shared/facts/sites/sites'
import { checkAnyLink } from '@shared/facts/sites/untested-link'
import { checkVideoLink } from '@shared/facts/sites/video-link'
import type { Backend } from '@shared/backend/backend'
import type { SettingsStore } from '@shared/backend/database/settings'
import { stopReading, type KnownVideo } from '@shared/backend/video/readings'

/** Why nothing was saved. The kind is a short word for programs, and the message is for people. */
export interface Problem {
  kind: string
  message: string
  /** The same without a sign-in or the name of a folder, if the message has one. An AI app must not learn of it. */
  forAi?: string
}

type Read = { ok: true; videos: KnownVideo[]; note?: string } | { ok: false; problem: Problem }

export const STOPPED: Problem = { kind: 'stopped', message: 'Stopped. Nothing was saved.' }

const problem = (kind: string, message: string): { ok: false; problem: Problem } => ({
  ok: false,
  problem: { kind, message },
})

/** The same words as in the window. */
export const problemOf = (failure: Failure, message?: string): Problem => ({
  kind: failure.kind,
  message: failureInWords(failure, message),
  ...((failure.signIn || message !== undefined) && {
    forAi: failureInWords({ ...failure, signIn: undefined }),
  }),
})

export const NOTICE =
  'Open Grabmux once and paste a link there. It shows a short notice about what you may save, and this works after you have confirmed it.'

/**
 * Reads a link for someone who does not use the window. The page there keeps what it shows. Whatever
 * the user has to agree to first is asked in the window, and never here.
 */
export async function readOutside(
  { backend, settings }: { backend: Backend; settings: SettingsStore },
  link: string,
  { mayTryUntested = false, signal }: { mayTryUntested?: boolean; signal: AbortSignal },
): Promise<Read> {
  const { noticeRead, storyNoticeRead, untestedSites } = settings.get()
  if (!noticeRead) return problem('notice', NOTICE)
  const checked = checkOutside(link, { mayTryUntested, untestedSites })
  if (!('id' in checked)) return checked
  if (isStory(checked.id) && !storyNoticeRead) {
    return problem(
      'notice',
      'This is a story, and its owner may see who opened it. Save one in the window of Grabmux first, which explains this.',
    )
  }
  const { readings } = backend
  const earlier = readings.warning(checked.id)
  if (earlier) return { ok: false, problem: problemOf(earlier) }

  const reading = readings.start(checked)
  const stop = () => void stopReading(reading)
  if (signal.aborted) stop()
  signal.addEventListener('abort', stop, { once: true })
  const read = await reading.read
  signal.removeEventListener('abort', stop)
  if (!read || signal.aborted) return { ok: false, problem: STOPPED }
  const { result, usedSession } = read
  if (result.status !== 'ok') {
    if (result.status === 'not-supported' && result.list) return LIST
    return { ok: false, problem: problemOf(await readings.failure(read, reading)) }
  }
  const { details, infoJson, post } = result
  const all = post?.videos ?? [{ details, infoJson }]
  // A page that nobody tested can show the videos of others beside its own.
  const isOnlyFirst = isUntested(checked.id) && all.length > 1
  const videos = (isOnlyFirst ? all.slice(0, 1) : all).map((video) => {
    const { details, infoJson } = video
    return { details, infoJson, usedSession, readAt: Date.now() }
  })
  if (videos.some(({ details }) => details.isLive)) {
    return problem(
      'live',
      'This is a live stream that is still running. Open its link in the window of Grabmux to record it.',
    )
  }
  for (const video of videos) readings.remember(video, videos.length)
  const note = `This page has ${all.length} videos, and this is about the first one. The window of Grabmux shows all of them.`
  return { ok: true, videos, ...(isOnlyFirst && { note }) }
}

const LIST = problem(
  'list',
  'This link opens a list of videos. Here Grabmux saves single videos. Open the list in the window of Grabmux, or use the link of one video.',
)

function checkOutside(
  link: string,
  { mayTryUntested, untestedSites }: { mayTryUntested: boolean; untestedSites: boolean },
): { id: string; url: string } | { ok: false; problem: Problem } {
  const known = checkVideoLink(link)
  if (known.ok) return known
  if (readListLink(link)) return LIST
  const any = checkAnyLink(link)
  if (!any.ok) return problem('wrong-link', any.message)
  if (!untestedSites) {
    return problem(
      'untested',
      `${known.message} You can allow other websites in the settings of Grabmux under Internet.`,
    )
  }
  return mayTryUntested ? any : problem('untested', known.message)
}
