import { z } from 'zod'
import { FUNCTION_IDS } from '@shared/facts/app/functions'
import { didSchema, hintIdSchema, hintSchema } from '@shared/facts/guide/hints'

/** What Grabmux says about its own functions. Nothing of it leaves the device. */
export const guideRequests = {
  /** Something that a hint depends on. Answers with the hint that fits now. */
  'guide:note': { input: didSchema, output: hintSchema.nullable() },
  'guide:hint': { input: z.undefined(), output: hintSchema.nullable() },
  /** The hint is on the page now. */
  'guide:shown': { input: z.strictObject({ id: hintIdSchema }), output: z.null() },
  /** The user has answered it, so it never comes again. */
  'guide:end': { input: z.strictObject({ id: hintIdSchema }), output: z.null() },
  /** The functions that are new in this version, until the user has seen the line about them. */
  'guide:news': { input: z.undefined(), output: z.array(z.enum(FUNCTION_IDS)) },
  'guide:news-seen': { input: z.undefined(), output: z.null() },
} as const
