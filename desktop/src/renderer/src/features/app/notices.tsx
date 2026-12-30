import { AppUpdateNotice } from './app-update'
import { CutOffNotice } from '@/features/problems/cut-off'
import { OutageTop } from '@/features/problems/outage'
import { PermissionNotice } from './permission-notice'

/** News that has nothing to do with one video. */
export const Notices = () => (
  <>
    <CutOffNotice />
    <OutageTop />
    <AppUpdateNotice />
    <PermissionNotice />
  </>
)
