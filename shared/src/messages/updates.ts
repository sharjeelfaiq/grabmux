import { z } from 'zod'

const engineName = z.enum(['yt-dlp', 'deno'])
/** Which versions of yt-dlp are used: the tested ones, or those with the newest repairs. */
const engineChannel = z.enum(['stable', 'preview'])
export type EngineChannel = z.infer<typeof engineChannel>

const engineStatus = z.object({
  engines: z.array(
    z.object({
      name: engineName,
      installed: z.string(),
      /** A newer version that can be installed. */
      update: z.string().nullable(),
      /** The version used before, which the user can go back to. */
      previous: z.string().nullable(),
    }),
  ),
  /** The kind of the yt-dlp version in use. */
  channel: engineChannel,
  isChecking: z.boolean(),
  /** When the last complete check ended, in milliseconds. */
  checkedAt: z.number().nullable(),
  /** What the newest versions weigh together. Null before a check. */
  bytes: z.number().nullable(),
  /** What Grabmux did without asking. */
  renewed: z.array(
    z.object({
      name: engineName,
      version: z.string(),
      /** In milliseconds. */
      at: z.number(),
      /** It did not work here, so the one before is used. */
      isBad: z.boolean(),
    }),
  ),
  /** The page may ask once whether Grabmux should do this by itself from now on. */
  isOffered: z.boolean(),
  problem: z.string().nullable(),
})
export type EngineStatus = z.infer<typeof engineStatus>

const appUpdateStatus = z.object({
  installed: z.string(),
  /** A newer version of Grabmux, if one was found. */
  update: z.string().nullable(),
  /** Percent, only while it is being downloaded. */
  progress: z.number().nullable(),
  isReady: z.boolean(),
  checkedAt: z.number().nullable(),
  problem: z.string().nullable(),
})
export type AppUpdateStatus = z.infer<typeof appUpdateStatus>

export const updateRequests = {
  'app-update:get': { input: z.undefined(), output: appUpdateStatus },
  'app-update:check': { input: z.undefined(), output: appUpdateStatus },
  'app-update:download': { input: z.undefined(), output: appUpdateStatus },
  /** Restarts Grabmux, unless a video is being downloaded. */
  'app-update:install': { input: z.undefined(), output: appUpdateStatus },
  'engines:get': { input: z.undefined(), output: engineStatus },
  'engines:check': { input: z.undefined(), output: engineStatus },
  /** Installs what the last check found. The page cannot name a file or address. */
  'engines:install': { input: z.undefined(), output: engineStatus },
  'engines:use-previous': { input: z.strictObject({ name: engineName }), output: engineStatus },
  /** Installs the newest preview of yt-dlp, or goes back to the stable version. */
  'engines:use-channel': {
    input: z.strictObject({ channel: engineChannel }),
    output: engineStatus,
  },
} as const
