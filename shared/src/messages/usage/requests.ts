import { z } from 'zod'
import { sentSchema, stepSchema, type Step } from '@shared/facts/usage/steps'

const usageState = z.object({
  /** There is a yes to the present question. */
  isOn: z.boolean(),
  /** The question is due. */
  asks: z.boolean(),
  /** The last steps since Grabmux was opened, exactly as they were sent. The newest one is the last. */
  sent: z.array(sentSchema),
})
export type UsageState = z.infer<typeof usageState>

/** How people go through Grabmux. Nothing leaves the device without a yes, see backend/usage/usage.ts. */
export const usageRequests = {
  /** Null while this Grabmux can send nothing. Then the page shows nothing about it. */
  'usage:get': { input: z.undefined(), output: usageState.nullable() },
  /** The question is on the page now. */
  'usage:asked': { input: z.undefined(), output: z.null() },
  'usage:answer': { input: z.strictObject({ isYes: z.boolean() }), output: usageState.nullable() },
  'usage:note': { input: stepSchema, output: z.null() },
} as const

/** The part of window.grabmux about it. */
export interface UsageApi {
  getUsage(): Promise<UsageState | null>
  usageAsked(): Promise<null>
  answerUsage(input: { isYes: boolean }): Promise<UsageState | null>
  noteUsage(step: Step): Promise<null>
}
