import { resultsSchema } from '@app/facts/engines/result'
import saved from '@/content/reliability.json'

/** Newest first. A wrong file stops the build. */
export const RESULTS = resultsSchema.parse(saved)
