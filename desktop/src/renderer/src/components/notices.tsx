import { AppUpdateNotice } from '@/components/app-update'
import { CutOffNotice } from '@/components/cut-off'
import { OutageTop } from '@/components/outage'
import { PermissionNotice } from '@/components/permission-notice'

/** News that has nothing to do with one video. */
export const Notices = () => (
  <>
    <CutOffNotice />
    <OutageTop />
    <AppUpdateNotice />
    <PermissionNotice />
  </>
)
