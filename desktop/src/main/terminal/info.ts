import { formatBytes } from '@shared/common/format-bytes'
import { formatDuration } from '@shared/common/format-duration'
import type { Outside } from '../outside/outside'
import { readOutside } from '../outside/read-outside'
import { videoFacts, type VideoFacts } from '../outside/video-facts'
import type { Terminal } from './connection'
import { plain, toJson } from '../outside/plain'
import { refuse, SAVED } from './refuse'

/** Says what a link leads to, and saves nothing. */
export async function infoFor(
  terminal: Terminal,
  { around }: Outside,
  { link, mayTryUntested, isJson }: { link: string; mayTryUntested: boolean; isJson: boolean },
): Promise<number> {
  terminal.showProgress('Reading the video')
  const read = await readOutside(around, link, { mayTryUntested, signal: terminal.closed })
  if (!read.ok) return refuse(terminal, read.problem, { isJson })
  const videos = read.videos.map(videoFacts)
  if (isJson) terminal.print(toJson({ ok: true, videos }))
  else terminal.print(videos.map(textOf).join('\n\n'))
  for (const note of [read.note, ...videos.map(({ note }) => note)]) if (note) terminal.say(note)
  return SAVED
}

function textOf({ title, channel, seconds, hasPicture, qualities }: VideoFacts): string {
  const about = [channel && plain(channel), seconds !== null && formatDuration(seconds)]
  const sizes = qualities.map(({ resolution, bytes }) =>
    [`  ${resolution}p`, bytes !== null && formatBytes(bytes)].filter(Boolean).join('  '),
  )
  return [
    plain(title),
    about.filter(Boolean).join(', '),
    ...(hasPicture ? sizes : ['  Only sound']),
  ]
    .filter(Boolean)
    .join('\n')
}
