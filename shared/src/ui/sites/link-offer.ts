import type { Video } from '@shared/api'
import { startIn } from '@shared/facts/sites/link-time'
import { partText, type Part } from '@shared/facts/parts/part'
import type { Choices } from '@shared/ui/video/choices'
import { toPieces } from '@shared/ui/parts/part-choices'

/** What a link says about a part of its video: it is a clip, or it starts at a time. */
function partOfLink(link: string, { clip, durationSeconds }: Video): Part | undefined {
  if (clip) return clip
  const start = startIn(link)
  const isInside = start !== undefined && start < Math.floor(durationSeconds ?? Infinity)
  return isInside ? { start, end: null } : undefined
}

/** A clip is saved as such. For a start time, nothing changes until the user wants it. */
export const usualPieces = (video: Video | undefined) => toPieces(video?.clip)

interface LinkOffer {
  text: string
  /** What the button does instead. */
  action: string
  choose: () => void
}

/** What to offer below the video. Null for most links. */
export function linkOffer(
  link: string,
  video: Video,
  { pieces, choosePieces }: Pick<Choices, 'pieces' | 'choosePieces'>,
): LinkOffer | null {
  const part = partOfLink(link, video)
  if (!part) return null
  const wanted = toPieces(part)
  const isChosen = JSON.stringify(pieces) === JSON.stringify(wanted)
  const { clip } = video
  const from = partText(part)
  return {
    text: clip ? `This link is a clip, ${from}.` : `This link starts at ${wanted[0]!.start}.`,
    action: isChosen
      ? 'Save the whole video'
      : clip
        ? 'Save only the clip'
        : `Save from ${wanted[0]!.start}`,
    choose: () => choosePieces(isChosen ? [] : wanted),
  }
}
