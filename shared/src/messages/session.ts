import { z } from 'zod'
import { siteSchema } from '@shared/facts/sites/site-schema'
import { SIGN_IN_SITES } from '@shared/facts/sites/sites'

const sessionReply = z.object({
  /** The sites with a saved sign-in. */
  saved: z.array(z.enum(SIGN_IN_SITES)),
  /** True when this request saved a new sign-in. */
  isAdded: z.boolean(),
  problem: z.string().nullable(),
  /** The name of the file with the new sign-in, which is still where the user has put it. */
  file: z.string().optional(),
})
export type SessionReply = z.infer<typeof sessionReply>

const extensionBrowser = z.enum(['chrome', 'firefox'])
export type ExtensionBrowser = z.infer<typeof extensionBrowser>

const ofSite = z.strictObject({ site: z.enum(SIGN_IN_SITES) })

export const sessionRequests = {
  /** The optional sign-ins, one for each site. Their content never reaches the page. */
  'session:get': { input: z.undefined(), output: sessionReply },
  /** Opens the file picker of the system. */
  'session:add': { input: ofSite, output: sessionReply },
  /** Deletes that file, when the user says so. Answers with a problem or null. */
  'session:delete-file': { input: z.undefined(), output: z.string().nullable() },
  'session:delete': { input: ofSite, output: sessionReply },
  /** The user wants to ask a site again that asked for proof that they are not a bot. */
  'bot-check:forget': { input: z.strictObject({ site: siteSchema }), output: z.null() },
  /** Opens an extension's page in the user's browser. Answers with a problem or null. */
  'session:open-extension': {
    input: z.strictObject({ browser: extensionBrowser }),
    output: z.string().nullable(),
  },
} as const
