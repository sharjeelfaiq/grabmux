import { z } from 'zod'

const sessionReply = z.object({
  isSaved: z.boolean(),
  /** True when this request saved a new sign-in. */
  isAdded: z.boolean(),
  problem: z.string().nullable(),
})
export type SessionReply = z.infer<typeof sessionReply>

const extensionBrowser = z.enum(['chrome', 'firefox'])
export type ExtensionBrowser = z.infer<typeof extensionBrowser>

export const sessionRequests = {
  /** The optional YouTube sign-in. Its content never reaches the page. */
  'session:get': { input: z.undefined(), output: sessionReply },
  /** Opens the Windows file picker. */
  'session:add': { input: z.undefined(), output: sessionReply },
  'session:delete': { input: z.undefined(), output: sessionReply },
  /** Opens an extension's page in the user's browser. Answers with a problem or null. */
  'session:open-extension': {
    input: z.strictObject({ browser: extensionBrowser }),
    output: z.string().nullable(),
  },
} as const
