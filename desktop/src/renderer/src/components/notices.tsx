import { AppUpdateNotice } from '@/components/app-update'
import { OutageTop } from '@/components/outage'
import { PermissionNotice } from '@/components/permission-notice'

/** News that has nothing to do with one video. */
export const Notices = () => (
  <>
    <OutageTop />
    <AppUpdateNotice />
    <PermissionNotice />
  </>
)
