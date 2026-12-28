import { isOver, noticeFileSchema } from '@app/facts/problems/outage'
import file from '../../../notice.json'

const { notice } = noticeFileSchema.parse(file)
// A damaged file stops the build, and the pages from before stay online.
/** The notice in the apps about a problem that everyone has. It is read when the pages are made. */
export const outage = notice && !isOver(notice, new Date()) ? notice : null
