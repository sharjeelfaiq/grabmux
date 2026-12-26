import { z } from 'zod'

/** On a site that nobody tested, it is a whole address. See sites.ts for what they look like. */
export const videoIdSchema = z.string().min(1).max(1050)
