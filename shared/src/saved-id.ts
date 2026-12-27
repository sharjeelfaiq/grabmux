import { videoIdSchema } from './messages/video-id'
import { isStatus } from './status'

/** For an ID that comes from another device. No site has such characters in the name of a video. */
export const savedIdSchema = videoIdSchema.refine((id) => isStatus(id) || !/[\s"'<>\\]/.test(id))
