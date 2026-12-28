import { z } from 'zod'
import { ownProxySchema } from '@shared/facts/internet/proxy'

const proxyReply = z.object({
  /** Null when none is saved. */
  proxy: ownProxySchema.nullable(),
  /** Why it was not saved. */
  problem: z.string().nullable(),
})
export type ProxyReply = z.infer<typeof proxyReply>

/** Which way Grabmux goes to the internet. */
export const connectionRequests = {
  'proxy:get': { input: z.undefined(), output: proxyReply },
  /** Saves it encrypted and uses it from now on. */
  'proxy:save': {
    input: z.object({
      address: z.string().max(300),
      user: z.string().max(200),
      /** Null keeps the saved one. */
      password: z.string().max(200).nullable(),
    }),
    output: proxyReply,
  },
  /** Deletes it with its name and password, and uses the one of the system again. */
  'proxy:delete': { input: z.undefined(), output: proxyReply },
  /** Asks two sites for something small. */
  'connection:test': {
    input: z.undefined(),
    output: z.object({ isOk: z.boolean(), text: z.string() }),
  },
} as const
