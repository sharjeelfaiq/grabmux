import { AppUpdateNotice } from './app-update'
import { OutageTop } from './outage'
import { PermissionNotice } from './permission-notice'

/** News that has nothing to do with one video. */
export const Notices = () => (
  <>
    <OutageTop />
    <AppUpdateNotice />
    <PermissionNotice />
  </>
)
