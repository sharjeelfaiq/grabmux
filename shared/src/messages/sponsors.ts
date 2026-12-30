import { z } from 'zod'
import { sponsorPartSchema } from '@shared/facts/parts/sponsors'

const sponsorReply = z.discriminatedUnion('status', [
  /** The user does not want this, or the video is of another site. */
  z.object({ status: z.literal('off') }),
  z.object({ status: z.literal('unreachable') }),
  /** Only the kinds that the user chose. There may be none. */
  z.object({ status: z.literal('found'), parts: z.array(sponsorPartSchema) }),
])
export type SponsorReply = z.infer<typeof sponsorReply>

export const sponsorRequests = {
  /** Asks SponsorBlock which parts viewers have marked in this video. */
  'sponsors:find': {
    input: z.strictObject({
      id: z.string().min(1).max(200),
      durationSeconds: z.number().min(0).nullable(),
    }),
    output: sponsorReply,
  },
} as const
