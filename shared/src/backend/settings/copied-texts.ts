import { z } from 'zod'
import { savedIdSchema } from '@shared/facts/saved/saved-id'
import { subtitleTrackSchema } from '@shared/facts/text/subtitles'
import { MOST_OF_DESCRIPTION, tidyDescription } from '@shared/facts/text/description'
import type { TextStore } from '@shared/backend/database/texts'
import { linesText, readLines } from '@shared/backend/text/paragraphs'

/** What is said in a video, in a copy for another device. */
export const copiedTextSchema = z.object({
  videoId: savedIdSchema,
  title: z.string().max(500),
  track: subtitleTrackSchema,
  tracks: z.array(subtitleTrackSchema).max(1000),
  /** The second, the text, and when each of its lines is said. */
  paragraphs: z
    .array(z.tuple([z.number().min(0), z.string().max(20_000), z.string().max(20_000)]))
    .max(100_000),
})
type CopiedText = z.infer<typeof copiedTextSchema>
/** The words that stand below it on its site. */
export const copiedDescriptionSchema = z.object({
  videoId: savedIdSchema,
  text: z.string().min(1).max(MOST_OF_DESCRIPTION),
})
export interface CopiedTexts {
  texts: CopiedText[]
  descriptions: z.infer<typeof copiedDescriptionSchema>[]
}

/** So many are written before something else gets a turn. */
const AT_ONCE = 5

/** The newest ones first. */
export function textsForCopy(texts: TextStore): CopiedTexts {
  const { said, described } = texts.forCopy()
  return {
    texts: said.flatMap((videoId) => {
      const text = texts.get(videoId)
      if (!text) return []
      const paragraphs = text.paragraphs.map(
        ({ seconds, text, lines }): CopiedText['paragraphs'][number] => [
          ...([seconds, text, linesText(lines)] as const),
        ],
      )
      return { videoId, ...text, paragraphs }
    }),
    descriptions: described.map((videoId) => ({ videoId, text: texts.description(videoId)! })),
  }
}

/** Those that this device can use. */
export const newTexts = (
  texts: TextStore,
  copied: CopiedTexts,
  saved: ReadonlySet<string>,
): CopiedTexts & { videos: number } => {
  const known = texts.known()
  const isNew = ({ videoId }: { videoId: string }) => saved.has(videoId) && !known.has(videoId)
  const said = copied.texts.filter(isNew)
  const descriptions = copied.descriptions.filter(
    ({ videoId }) => saved.has(videoId) && !texts.description(videoId),
  )
  const videos = new Set([...said, ...descriptions].map(({ videoId }) => videoId)).size
  return { texts: said, descriptions, videos }
}

/** Answers to how many videos something was added. A text that is here already stays. */
export async function addTexts(
  texts: TextStore,
  copied: CopiedTexts,
  saved: ReadonlySet<string>,
): Promise<number> {
  // The one that is written last is found first.
  const { videos, ...fresh } = newTexts(texts, copied, saved)
  const wanted = [...fresh.texts].reverse()
  for (const [index, { videoId, paragraphs, ...text }] of wanted.entries()) {
    if (index % AT_ONCE === 0) await new Promise((done) => setTimeout(done, 0))
    texts.put(videoId, {
      ...text,
      paragraphs: paragraphs.map(([seconds, text, lines]) => ({
        ...{ seconds, text },
        lines: readLines(lines),
      })),
    })
  }
  for (const [index, { videoId, text }] of [...fresh.descriptions].reverse().entries()) {
    if (index % AT_ONCE === 0) await new Promise((done) => setTimeout(done, 0))
    texts.putDescription(videoId, tidyDescription(text))
  }
  return videos
}
