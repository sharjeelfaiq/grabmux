import { AppUpdateNotice } from './app-update'
import { CutOffNotice } from './cut-off'
import { OutageTop } from './outage'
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
