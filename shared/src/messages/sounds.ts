import { z } from 'zod'
import { isSoundChoice } from '@shared/facts/app/sounds'

/** One of Grabmux by its ID, or one of the device by its name, which another device can have too. */
export const soundChoiceSchema = z.string().max(300).refine(isSoundChoice)

/** Why nothing would be heard now. */
const silenceSchema = z.enum(['call', 'do-not-disturb', 'ringer', 'volume'])
export type Silence = z.infer<typeof silenceSchema>

export const deviceSoundsSchema = z.object({
  /** The names of the notification sounds that belong to the device. */
  device: z.array(z.string()),
  /** What the user has set in Android itself, which Grabmux keeps. Without a name, it is silent there. */
  outside: z.array(
    z.object({ sound: z.enum(['saved', 'needs-you']), name: z.string().nullable() }),
  ),
  silence: silenceSchema.nullable(),
})
export type DeviceSounds = z.infer<typeof deviceSoundsSchema>
