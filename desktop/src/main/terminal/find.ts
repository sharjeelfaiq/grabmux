import type { Outside } from '../outside/outside'
import type { Terminal } from './connection'
import { linkTo } from '@shared/facts/sites/video-link'
import { timeOf } from '@shared/facts/text/video-text'
import type { FoundVideo } from '@shared/backend/text/search-texts'
import { plain, toJson } from '../outside/plain'
import { SAVED } from './refuse'

/** Lists the saved videos with these words: in the title, in what is said or below the video. It only reads. */
export function findFor(
  terminal: Terminal,
  { around }: Outside,
  { words, isJson }: { words: string; isJson: boolean },
): number {
  const found = around.backend.findSaved(words)
  if (isJson) {
    const videos = found.map(({ videoId, ...video }) => ({ ...video, link: linkTo(videoId) }))
    terminal.print(toJson({ ok: true, videos }))
  } else if (found.length > 0) terminal.print(found.map(textOf).join('\n\n'))
  if (found.length === 0) terminal.say('None of your saved videos has these words.')
  return SAVED
}

function textOf({ title, file, places, more, below }: FoundVideo): string {
  return [
    plain(title),
    `  ${file}`,
    ...places.map(({ seconds, text }) => `  ${timeOf(seconds)}  ${plain(text)}`),
    ...(more > 0 ? [`  and ${more} more ${more === 1 ? 'place' : 'places'}`] : []),
    ...(below === null ? [] : [`  Below it: ${plain(below)}`]),
  ].join('\n')
}
