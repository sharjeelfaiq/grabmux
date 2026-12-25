import { z } from 'zod'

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
} as const
