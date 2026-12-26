import { z } from 'zod'

const item = z.object({ title: z.string(), bytes: z.number() })
export type SendItem = z.infer<typeof item>

const state = z.object({
  /**
   * - closed: nothing listens and nothing is sent
   * - code: the phone has to read the code on the screen of the PC
   * - connect: the phone asks whether it shall look for the PC whose code was read
   * - looking: the phone looks for the PC
   * - compare: both screens show the same digits, and the user compares them
   * - ask: the other device wants to send something
   * - wait: the other device has to answer
   * - moving, done
   * - failed: with a problem
   */
  step: z.enum([
    ...[
      'closed',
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
  /** What the phone reads with its camera. Only on the PC. */
  address: z.string().nullable(),
  digits: z.string().nullable(),
  /** How the other device is called, or its address before that is known. */
  device: z.string().nullable(),
  /** What this device sends, and what it is offered. */
  going: z.array(item),
  coming: z.array(item),
  moving: z
    .object({ title: z.string(), bytes: z.number(), total: z.number(), isComing: z.boolean() })
    .nullable(),
  sent: z.number(),
  received: z.number(),
  problem: z.string().nullable(),
  /** The number of the latest question. */
  question: z.number(),
})
export type SendState = z.infer<typeof state>

const devices = z.array(z.object({ id: z.string(), name: z.string(), addedAt: z.number() }))
export type SendDevices = z.infer<typeof devices>

/** Sends saved videos between a phone and a PC in the same home network. */
export const sendRequests = {
  /** Without numbers, only to receive. The address is what the phone read from the screen of the PC. */
  'send:open': {
    input: z.object({
      ids: z.array(z.number().int()).max(100),
      address: z.string().max(1000).optional(),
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
