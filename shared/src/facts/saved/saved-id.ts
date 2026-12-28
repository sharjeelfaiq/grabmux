import { videoIdSchema } from '@shared/messages/video-id'
import { isStatus } from '@shared/facts/statuses/status'

/** For an ID that comes from another device. No site has such characters in the name of a video. */
export const savedIdSchema = videoIdSchema.refine((id) => isStatus(id) || !/[\s"'<>\\]/.test(id))
