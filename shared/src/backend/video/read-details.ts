import { isClip, isMusic, isUntested, siteOf, type Site } from '@shared/sites'
import { checkAnyLink } from '@shared/untested-link'
import { KEPT_MESSAGE, type KeptPlayers } from '../engines/keep-player'
import type { Programs } from '../engines/programs'
import { plannedFacts } from '../planned/planned-facts'
import type { JobLog } from '@platform/job-log'
import { runProgram } from '@platform/run-program'
import { classifyFailure } from './classify-failure'
import { parseDetails, type DetailsResult } from './parse-details'
import { knownInError, MOST_ON_PAGE } from './untested-page'
import { playerOf } from './vimeo'
import { commonArgs, isMessage, ytDlp } from './yt-dlp'

/**
 * yt-dlp picks streams even when it only reads the details, and downloads a piece of
 * those that may be protected to test them. The end is what it uses by default.
 */
const UNPROTECTED_FIRST = 'bv*[has_drm!=?maybe]+ba[has_drm!=?maybe]/b[has_drm!=?maybe]/bv*+ba/b'

export interface ReadDetailsRun {
  result: Promise<DetailsResult>
  stop: () => Promise<void>
}

/** yt-dlp says this when YouTube sent the names of versions without their addresses. */
const HELD_BACK = /YouTube may have enabled the SABR-only streaming experiment/
/** With a better version than this, nothing that matters is missing. */
const LOW = 480

/** Often another way of asking YouTube still gave the better versions, and then there is nothing to say. */
function noteHeldBack(result: DetailsResult, output: string): DetailsResult {
  if (result.status !== 'ok' || !HELD_BACK.test(output)) return result
  const sides = result.details.formats.flatMap(({ width, height }) =>
    width && height ? [Math.min(width, height)] : [],
  )
  if (Math.max(0, ...sides) > LOW) return result
  return { ...result, details: { ...result.details, isHeldBack: true } }
}

/** yt-dlp says this when streams are missing because YouTube's player was not understood. */
const NOT_SOLVED = /challenge solving failed|Signature solving failed/
const NO_FOLDER = 'Invalid plugin directory'

/** The parts of yt-dlp for the sites whose posts can hold something of another site. */
const READERS: Partial<Record<Site, string>> = {
  x: 'twitter,twitter:shortener',
  reddit: 'reddit',
  pinterest: 'pinterest',
  // The first ones are Grabmux's own, see engines/post-sites.ts.
  snapchat: 'snapchat:spotlight,snapchatspotlight',
  linkedin: 'linkedin:post,linkedin',
  bluesky: 'bluesky',
  soundcloud: 'soundcloud',
  bandcamp: 'bandcamp',
  mixcloud: 'mixcloud',
}
const SHORT_LINK =
  /^https:\/\/(v\.redd\.it|www\.reddit\.com\/(?!comments\/)|pin\.it|on\.soundcloud\.com|t\.snapchat\.com|www\.snapchat\.com\/t\/|lnkd\.in)/

/**
 * A post of these sites can link to any page, which yt-dlp would then read too. Only the site itself
 * knows where its short links lead, so yt-dlp has to follow those. problemOfPost looks at the end.
 */
function onlyFrom(site: Site, link: string): string[] {
  const own = READERS[site]
  if (!own) return []
  const isShort = site !== 'x' && SHORT_LINK.test(link)
  if (isShort && site === 'soundcloud') {
    // It can also open a set or a person. Then only the name of the list matters.
    const readers = `${own},soundcloud:set,soundcloud:user,generic`
    return ['--use-extractors', readers, '--flat-playlist', '--playlist-items', '1']
  }
  return ['--use-extractors', isShort ? `${own},generic` : own]
}

/** With this, yt-dlp also tells what it knows about a video without streams. */
const NO_ERROR = '--ignore-no-formats-error'
const isUpcoming = (result: DetailsResult): boolean =>
  result.status === 'failed' && classifyFailure(result.output) === 'upcoming'

const nameOfLink = (link: string): string => {
  const check = checkAnyLink(link)
  return check.ok ? check.id : ''
}

interface Asked {
  log?: JobLog
  /** Of a video that is protected with one. It is told only to yt-dlp. */
  password?: string
  /** It had not started yet, so YouTube is asked in the way that tells when it will. */
  isPlanned?: boolean
}

/** Asks yt-dlp what a link points to. Nothing is downloaded. */
export function readDetails(programs: Programs, link: string, asked: Asked = {}): ReadDetailsRun {
  // Only YouTube has a player that is worth keeping. For the others, the same folder has the file that
  // tells whether someone signed in was shown a public video.
  const site = siteOf(nameOfLink(link))
  // The other files know where Kick has its newer clips, how to read some sites with posts, and
  // whether a video of Facebook is a stream that still runs.
  const isHelped = /^(youtube|kick|facebook|snapchat|linkedin|bluesky)$/.test(site)
  const isSignedIn = programs.ytDlp.leadingArgs?.includes('--cookies')
  const keep = isHelped || isSignedIn ? programs.ytDlp.keep : undefined
  let isStopped = false
  let current = runOnce(programs, link, asked, keep)
  const result = current.result.then(async ({ details, output, usedKept }) => {
    if (isStopped) return details
    // Something may have deleted the folder since Grabmux started.
    if (keep && output.includes(NO_FOLDER)) {
      current = runOnce(programs, link, asked)
      return (await current.result).details
    }
    if (site === 'youtube' && !asked.isPlanned && isUpcoming(details)) {
      current = runOnce(programs, link, { ...asked, isPlanned: true }, keep)
      const again = (await current.result).details
      return again.status === 'failed' ? details : again
    }
    if (!keep || !usedKept || !NOT_SOLVED.test(output)) return details
    // What was kept may be the reason, and a video must not lose a quality because of it.
    current = runOnce(programs, link, asked, keep, ['--rm-cache-dir'])
    const again = (await current.result).details
    return again.status === 'failed' ? details : again
  })
  return {
    result,
    stop: async () => {
      isStopped = true
      await current.stop()
    },
  }
}

function runOnce(
  programs: Programs,
  link: string,
  { log, password, isPlanned }: Asked,
  keep?: KeptPlayers,
  extraArgs: string[] = [],
) {
  const name = nameOfLink(link)
  const site = siteOf(name)
  const isOther = isUntested(name)
  const page = site === 'vimeo' ? playerOf(link) : { link, args: [] }
  let usedKept = false
  const start = Date.now()
  const json: string[] = []
  const messages: string[] = []
  const program = runProgram({
    ...ytDlp(programs),
    args: [
      ...commonArgs(programs, name, keep),
      ...extraArgs,
      // Otherwise one photo in a post would hide its videos. Of a track, the error says why there is none.
      ...((site === 'youtube' && !isPlanned) || isMusic(site) || isOther ? [] : [NO_ERROR]),
      ...(isOther ? ['--playlist-items', `1:${MOST_ON_PAGE}`] : []),
      ...onlyFrom(site, link),
      ...page.args,
      '-f',
      UNPROTECTED_FIRST,
      '--dump-single-json',
    ],
    // One argument, so that no password can be taken for an option.
    secretArgs: password ? [`--video-password=${password}`] : [],
    links: [page.link],
    timeLimitMs: 90_000,
    log,
    // stdout is the JSON result, which is large.
    shouldLog: (_line, source) => source === 'stderr',
    onLine: (line, source) => {
      if (source === 'stdout') json.push(line)
      else if (isMessage(line)) messages.push(line)
      else if (line.startsWith(KEPT_MESSAGE)) usedKept = true
    },
  })
  const finish = (details: DetailsResult, output: string) => {
    const seconds = ((Date.now() - start) / 1000).toFixed(1)
    log?.write(`Reading took ${seconds} s${usedKept ? ' with the kept player' : ''}`)
    return { details, output, usedKept }
  }
  const result = program.finished.then(({ code, reason }) => {
    const output = messages.join('\n')
    const failed = (text: string) => finish({ status: 'failed', output: text }, output)
    if (reason === 'time-limit') {
      return failed(`${output}\nReading the video details took too long.`)
    }
    if (code !== 0) {
      const list = isOther && knownInError(output)
      if (list) return finish({ status: 'not-supported', reason: 'elsewhere', list }, output)
      return failed(output)
    }
    const details = parseDetails(json.join('\n'), site, name)
    if (site === 'youtube' && details.status === 'not-supported' && isPlanned) {
      // Without the error, yt-dlp only warns about what is wrong with the video.
      if (details.reason !== 'upcoming') {
        return classifyFailure(output) === 'unknown' ? finish(details, output) : failed(output)
      }
      return finish({ ...details, planned: plannedFacts(json.join('\n'), output) }, output)
    }
    if (site !== 'youtube' || details.status !== 'ok' || !name) {
      return finish(noteHeldBack(details, output), output)
    }
    const { id, clip } = details.details
    if (isClip(name) && !clip) return failed(`${output}\nThe clip could not be read.`)
    // For a film that must be paid for, yt-dlp returns its trailer instead.
    const isTrailer = id !== (clip?.id ?? name)
    const trailer: DetailsResult = { status: 'not-supported', reason: 'purchase' }
    return finish(isTrailer ? trailer : noteHeldBack(details, output), output)
  })
  return { result, stop: program.stop }
}
