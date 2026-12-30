import { z } from 'zod'

const id = z.number().int().positive()
export const COLLECTION_NAME_LENGTH = 60
export const MOST_COLLECTIONS = 100
export const collectionNameSchema = z.string().trim().min(1).max(COLLECTION_NAME_LENGTH)
/** The numbers of saved videos. */
const videos = z.array(id).max(100_000)

/**
 * The one that Grabmux brings along. No collection of the user can get its number, so one with the same
 * name stays as it is.
 */
export const FAVOURITES = { id: 1_000_000_000, name: 'Favourites' } as const

const collection = z.object({ id, name: z.string() })
/** A list with a name of its own, in which the user puts saved videos. The files stay where they are. */
export type Collection = z.infer<typeof collection>

const change = z.discriminatedUnion('do', [
  /** One with this name gets the videos if there is one already. */
  z.strictObject({ do: z.literal('add'), name: collectionNameSchema, videos }),
  z.strictObject({ do: z.literal('rename'), id, name: collectionNameSchema }),
  /** One place up or down. */
  z.strictObject({ do: z.literal('move'), id, by: z.union([z.literal(-1), z.literal(1)]) }),
  /** Only the collection. The videos and their files stay. */
  z.strictObject({ do: z.literal('remove'), id }),
  z.strictObject({ do: z.literal('put'), id, add: videos, takeOut: videos }),
])
export type CollectionChange = z.infer<typeof change>

export const collectionRequests = {
  /** In the order of the user, without the favourites. */
  'collections:get': { input: z.undefined(), output: z.array(collection) },
  'collections:change': { input: change, output: z.array(collection) },
} as const
