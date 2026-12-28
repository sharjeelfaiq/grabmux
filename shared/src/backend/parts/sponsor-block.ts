import { z } from 'zod'
import { sha256 } from '@platform/system'
import type { Settings, SponsorReply } from '@shared/api'
import { siteOf } from '@shared/facts/sites/sites'
import { sponsorKindSchema, type SponsorPart } from '@shared/facts/parts/sponsors'
import type { Fetch } from '@shared/backend/engines/releases'

/** SponsorBlock is a free service where viewers mark such parts. See docs/security.md. */
const ADDRESS = 'https://sponsor.ajay.app/api/skipSegments/'
/** All kinds, so the service does not learn what this user chose. */
const QUERY = new URLSearchParams({
  service: 'YouTube',
  categories: JSON.stringify(sponsorKindSchema.options),
  actionTypes: '["skip"]',
})
const TIME_LIMIT_MS = 10_000
const MAX_CHARACTERS = 5_000_000
const KEPT_ANSWERS = 50

const segmentSchema = z.object({
  category: z.string(),
  segment: z.tuple([z.number(), z.number()]),
  videoDuration: z.number().nullish(),
})
const answerSchema = z.array(
  z.object({ videoID: z.string(), segments: z.array(segmentSchema.nullable().catch(null)) }),
)
type Segment = z.infer<typeof segmentSchema>

/** What is known about a video when its parts are looked for. */
interface MarkedVideo {
  id: string
  durationSeconds: number | null
}

/** Knows which parts of a video viewers have marked. Asks only while the user wants it. */
export class SponsorBlock {
  private readonly answers = new Map<string, Segment[]>()

  constructor(private readonly options: { fetch: Fetch }) {}

  /** Never throws. */
  async find(
    { sponsorParts, sponsorKinds }: Pick<Settings, 'sponsorParts' | 'sponsorKinds'>,
    { id, durationSeconds }: MarkedVideo,
  ): Promise<SponsorReply> {
    if (sponsorParts === 'off' || siteOf(id) !== 'youtube') return { status: 'off' }
    try {
      const segments = this.answers.get(id) ?? (await this.ask(id))
      const parts = segments
        .flatMap((segment) => partOf(segment, durationSeconds))
        .filter(({ kind }) => sponsorKinds.includes(kind))
      return { status: 'found', parts: parts.sort((a, b) => a.start - b.start) }
    } catch {
      return { status: 'unreachable' }
    }
  }

  private async ask(id: string): Promise<Segment[]> {
    // The service gets only these four characters, which many videos share, and answers about all of
    // them. So it does not learn which video this is.
    const begin = (await sha256(id)).slice(0, 4)
    const response = await this.options.fetch(`${ADDRESS}${begin}?${QUERY.toString()}`, {
      headers: { 'User-Agent': 'Grabmux' },
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(TIME_LIMIT_MS),
    })
    // It says 404 when nobody has marked anything in any of them.
    if (!response.ok && response.status !== 404) throw new Error(`Status ${response.status}`)
    const text = response.ok ? await response.text() : '[]'
    if (text.length > MAX_CHARACTERS) throw new Error('The answer is too long')
    const found = answerSchema.parse(JSON.parse(text)).find(({ videoID }) => videoID === id)
    const segments = (found?.segments ?? []).filter((one) => one !== null)
    this.answers.set(id, segments)
    const [oldest] = this.answers.keys()
    if (oldest !== undefined && this.answers.size > KEPT_ANSWERS) this.answers.delete(oldest)
    return segments
  }
}

/** Nothing for a part that is not about the video as it is now. */
function partOf(
  { category, segment: [start, end], videoDuration }: Segment,
  durationSeconds: number | null,
): SponsorPart[] {
  const kind = sponsorKindSchema.safeParse(category)
  const last = Math.min(end, durationSeconds ?? end)
  if (!kind.success || start < 0 || last <= start) return []
  // The video was changed since then. yt-dlp uses the same limits.
  const change = videoDuration && durationSeconds ? Math.abs(durationSeconds - videoDuration) : 0
  if (change >= 1 && (change >= 5 || change / (last - start) >= 0.05)) return []
  return [{ kind: kind.data, start: start <= 1 ? 0 : start, end: last }]
}
