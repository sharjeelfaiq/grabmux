import { useAppStore } from '@shared/ui/app/app-store'
import { PermissionsAndroid, Platform } from 'react-native'

const POST = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
/** Older versions of Android show notifications without a question. */
const isAsked = () => Platform.OS === 'android' && Number(Platform.Version) >= 33

let hasAsked = false

export const canNotify = async (): Promise<boolean> =>
  !isAsked() || !POST || (await PermissionsAndroid.check(POST))

/**
 * Asked once, at the first download, when it is clear what it is for: the progress is in a
 * notification. A no is fine, and the download goes on without it.
 */
export async function askForNotifications(): Promise<void> {
  if (hasAsked || !isAsked() || !POST) return
  hasAsked = true
  if (useAppStore.getState().settings?.notifications === false) return
  if (!(await canNotify())) await PermissionsAndroid.request(POST).catch(() => undefined)
}
