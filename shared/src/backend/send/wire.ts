import { randomUUID } from 'node:crypto'
import { sha256 } from '@platform/system'
import { deviceKind } from '@shared/api'
import { qualityChoiceSchema } from '@shared/facts/video/quality'
import { tidyDescription } from '@shared/facts/text/description'
import { savedIdSchema } from '@shared/facts/saved/saved-id'
import { z } from 'zod'
import { isSafeName } from './safe-name'

// What the phone and the PC say to each other. The phone asks and the PC answers, over a connection that
// is encrypted with TLS. Each knows the other by the fingerprint of its certificate.

/** Goes up when an older version could misunderstand a newer one. */
export const VERSION = 1
const MOST_ITEMS = 100
/** With the small pictures of the videos. */
export const MOST_TEXT = 12_000_000
export const MOST_PICTURES = 8_000_000
/** Of a device that is not paired. */
export const MOST_TEXT_OF_STRANGERS = 2000

const hex = z.string().regex(/^[0-9a-f]{64}$/)
/** Written by the other device, and shown on the screen. */
const deviceName = z.string().transform((name) => {
  const plain = name.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').trim()
  return plain.slice(0, 40) || 'Another device'
})
/** Published versions do not say it. The side that calls them takes them for a PC, and the other one for a phone. */
const kind = deviceKind.optional()
const offered = z.object({
  videoId: savedIdSchema,
  title: z.string().max(500),
  quality: qualityChoiceSchema,
  durationSeconds: z.number().min(0).nullable(),
  files: z
    .array(
      z.object({
        title: z.string().max(500),
        name: z.string().refine(isSafeName),
        bytes: z.number().int().min(1),
      }),
    )
    .min(1)
    .max(1000),
  /** A small JPEG as Base64. */
  picture: z
    .string()
    .max(400_000)
    .regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/)
    .nullable(),
  /** The words below the video. An older version neither sends nor reads them. */
  description: z.string().transform(tidyDescription).optional().catch(undefined),
})
export type Offered = z.infer<typeof offered>
const offers = z.object({ items: z.array(offered).max(MOST_ITEMS) })
const nothing = z.object({})
const place = z.object({ item: z.number().int().min(0), file: z.number().int().min(0) })
const reply = z.object({ state: z.enum(['waiting', 'yes', 'no']) })

/** Every call, with what it needs and what it is answered with. */
export const calls = {
  /** Each says whether it knows the other one already. */
  hello: {
    input: z.object({
      ...{ version: z.number().int(), name: deviceName, isKnown: z.boolean() },
      kind,
    }),
    output: z.object({
      ...{ version: z.number().int(), name: deviceName, isPaired: z.boolean() },
      kind,
    }),
  },
  // Pairing. The phone binds itself to its number before it learns the one of the PC, so nobody between
  // them can choose numbers that lead to the same digits on both sides.
  'pair-begin': { input: z.object({ promise: hex }), output: z.object({ number: hex }) },
  'pair-open': { input: z.object({ number: hex }), output: nothing },
  /** What the user of the phone said, or null. It is asked again until both users have answered. */
  'pair-answer': { input: z.object({ yes: z.boolean().nullable() }), output: reply },
  /** What each of them wants to send. */
  offer: { input: offers, output: offers },
  /** Whether the user of the PC wants what the phone offers. */
  wanted: { input: nothing, output: reply },
  /** How much of a file the PC has. */
  have: { input: place, output: z.object({ bytes: z.number().int().min(0) }) },
  /** The checksum of a file that the phone got. */
  sum: { input: place, output: z.object({ sha256: hex }) },
  /** All files of an item are there. The PC checks and saves them. */
  finish: {
    input: z.object({ item: z.number().int().min(0), sums: z.array(hex).max(1000) }),
    output: z.object({ problem: z.string().max(500).nullable() }),
  },
  /** The phone has saved an item. */
  saved: { input: z.object({ item: z.number().int().min(0) }), output: nothing },
  end: { input: nothing, output: nothing },
} as const
export type CallName = keyof typeof calls
export type CallInput<N extends CallName> = z.output<(typeof calls)[N]['input']>
export type CallOutput<N extends CallName> = z.output<(typeof calls)[N]['output']>
/** Everything else needs a device that is paired. */
export const FOR_STRANGERS: readonly string[] = [
  'hello',
  'pair-begin',
  'pair-open',
  'pair-answer',
  'end',
] satisfies CallName[]

/** For pairing, and never used twice. */
export const newNumber = (): Promise<string> =>
  sha256(`${randomUUID()}${randomUUID()}${randomUUID()}`)
export const promiseOf = (number: string): Promise<string> => sha256(`grabmux promise ${number}`)

interface Pair {
  phone: string
  pc: string
  phoneNumber: string
  pcNumber: string
}
/** Six digits that both sides work out by themselves, from both certificates and both numbers. */
export async function digitsOf({ phone, pc, phoneNumber, pcNumber }: Pair): Promise<string> {
  const sum = await sha256(['grabmux pair', phone, pc, phoneNumber, pcNumber].join('\n'))
  return String(Number.parseInt(sum.slice(0, 12), 16) % 1_000_000).padStart(6, '0')
}
