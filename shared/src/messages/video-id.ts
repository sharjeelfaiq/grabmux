import { z } from 'zod'

/** The names of posts can be long. See sites.ts for what they look like. */
export const videoIdSchema = z.string().min(1).max(250)
