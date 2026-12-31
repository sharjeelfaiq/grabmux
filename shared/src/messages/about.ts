import { z } from 'zod'
import { failureSchema } from '@shared/facts/problems/failures'
import { healthSchema } from '@shared/facts/problems/health'
import { outageNewsSchema } from '@shared/facts/problems/outage'

const licenceName = z.enum([
  'grabmux',
  'yt-dlp',
  'deno',
  'quickjs',
  'python',
  'ffmpeg',
  'packages',
  'chromium',
])
export type LicenceName = z.infer<typeof licenceName>

const about = z.object({
  version: z.string(),
  programs: z.array(
    z.object({
      name: z.enum(['yt-dlp', 'deno', 'quickjs', 'python', 'ffmpeg']),
      title: z.string(),
      version: z.string(),
      licence: z.string(),
    }),
  ),
})
export type About = z.infer<typeof about>

export const aboutRequests = {
  'about:get': { input: z.undefined(), output: about },
  /** Opens a text that came with the app. Answers with a problem or null. */
  'licence:open': { input: z.strictObject({ name: licenceName }), output: z.string().nullable() },
  /** Works only for logs named in a failure. Answers with a problem or null. */
  'log:show': {
    input: z.strictObject({ log: z.string().max(200), action: z.enum(['open', 'copy']) }),
    output: z.string().nullable(),
  },
  /** Opens the feedback form in the user's browser. Answers with a problem or null. */
  'feedback:open': { input: z.undefined(), output: z.string().nullable() },
  /** Opens the website, its help, one of its guides or its page about a problem in the user's browser. Answers with a problem or null. */
  'website:open': {
    input: z.strictObject({
      page: z.enum(['home', 'help', 'terminal', 'aiApps']),
      problem: failureSchema.shape.kind.optional(),
    }),
    output: z.string().nullable(),
  },
  /** The same for the form without an account. The page offers it only when there is one. */
  'report:open': { input: z.undefined(), output: z.string().nullable() },
  /** An error of the page that nobody expected. It stays on the device. */
  'crash:note': { input: z.strictObject({ text: z.string().max(10_000) }), output: z.null() },
  /** How the last downloads ended. It is counted on the device and sent nowhere. */
  'health:get': { input: z.undefined(), output: healthSchema },
  /** Puts the last ones into the clipboard, without links and names. */
  'crash:copy': { input: z.undefined(), output: z.null() },
  /** Puts the sentence for a friend into the clipboard. */
  'friend:copy': { input: z.undefined(), output: z.null() },
  /** Puts the address of the page with both apps into the clipboard. */
  'apps:copy-address': { input: z.undefined(), output: z.null() },
  /** A problem that everyone has at the moment. Asked at the start and after a failure. */
  'outage:get': { input: z.undefined(), output: outageNewsSchema.nullable() },
  /** Does not show this one at the top again. */
  'outage:close': { input: z.strictObject({ id: z.string().max(40) }), output: z.null() },
} as const
