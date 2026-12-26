import { z } from 'zod'

const openReply = z.discriminatedUnion('status', [
  z.object({ status: z.literal('closed') }),
  z.object({ status: z.literal('refused'), message: z.string() }),
  z.object({ status: z.literal('ok'), name: z.string(), text: z.string() }),
])
export type LinkFileReply = z.infer<typeof openReply>

const saveReply = z.discriminatedUnion('status', [
  z.object({ status: z.literal('closed') }),
  z.object({ status: z.literal('failed'), message: z.string() }),
  z.object({ status: z.literal('ok'), links: z.number() }),
])
export type SaveLinksReply = z.infer<typeof saveReply>

/** Text files with one link on each line. The page reads what is in them, and never names a file. */
export const linkFileRequests = {
  /** The user chooses one. */
  'links:open': { input: z.undefined(), output: openReply },
  /** The one that another app shared to Grabmux. */
  'links:take': { input: z.undefined(), output: openReply },
  'links:save': {
    input: z.strictObject({ from: z.enum(['queue', 'history']) }),
    output: saveReply,
  },
} as const
