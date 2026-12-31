import { z } from 'zod'

const item = z.object({ title: z.string(), bytes: z.number() })
export type SendItem = z.infer<typeof item>

export const deviceKind = z.enum(['phone', 'pc'])
export type DeviceKind = z.infer<typeof deviceKind>

const state = z.object({
  /**
   * - closed: nothing listens and nothing is sent
   * - making: a phone makes the code that it shows, which can take a while
   * - code: one device shows the code, and the other one has to read it
   * - connect: the user is asked whether to look for the device whose code was read
   * - looking: this device looks for the other one
   * - compare: both screens show the same digits, and the user compares them
   * - ask: the other device wants to send something
   * - wait: the other device has to answer
   * - moving, done
   * - failed: with a problem
   */
  step: z.enum([
    ...[
      'closed',
      'making',
      'code',
      'connect',
      'looking',
      'compare',
      'ask',
      'wait',
      'moving',
      'done',
      'failed',
    ],
  ] as const),
  /** What the camera of the other device reads. Only on the one that shows the code. */
  address: z.string().nullable(),
  digits: z.string().nullable(),
  /** How the other device is called, or its address before that is known. */
  device: z.string().nullable(),
  /** What the other device is, or null before that is known. */
  other: deviceKind.nullable(),
  /** What this device sends, and what it is offered. */
  going: z.array(item),
  coming: z.array(item),
  /** So many bytes are free here for what is offered. Null if that is not known. */
  room: z.number().nullable(),
  moving: z
    .object({ title: z.string(), bytes: z.number(), total: z.number(), isComing: z.boolean() })
    .nullable(),
  sent: z.number(),
  received: z.number(),
  problem: z.string().nullable(),
  /** One sentence about the connection, like that it is a slow one. */
  note: z.string().nullable(),
  /** The number of the latest question. */
  question: z.number(),
})
export type SendState = z.infer<typeof state>

const devices = z.array(z.object({ id: z.string(), name: z.string(), addedAt: z.number() }))
export type SendDevices = z.infer<typeof devices>

/** Sends saved videos between two devices. */
export const sendRequests = {
  /** Without numbers, only to receive. The address is what the camera read from the screen of the other device. */
  'send:open': {
    input: z.object({
      ids: z.array(z.number().int()).max(100),
      address: z.string().max(1000).optional(),
      /** Whether a phone shows a code. A PC always does, and whoever has read an address never. */
      shows: z.boolean().optional(),
    }),
    output: state,
  },
  /** To the question that the user has seen. */
  'send:answer': {
    input: z.object({ yes: z.boolean(), question: z.number().int() }),
    output: z.null(),
  },
  'send:close': { input: z.undefined(), output: z.null() },
  'send:devices': { input: z.undefined(), output: devices },
  'send:forget': { input: z.object({ id: z.string().max(100) }), output: devices },
} as const
