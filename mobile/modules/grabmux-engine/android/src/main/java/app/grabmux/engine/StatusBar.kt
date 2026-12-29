package app.grabmux.engine

import android.app.Notification
import android.app.NotificationManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.provider.Settings

/**
 * Something that runs now can be a small sign in the status bar and stand at the top of the lock screen since
 * Android 16. Google calls it a Live Update. Android decides, and otherwise it is a usual notification.
 */
internal object StatusBar {
  /** Notification.EXTRA_REQUEST_PROMOTED_ONGOING, which the first Android 16 knows without having the name. */
  private const val WISH = "android.requestPromotedOngoing"

  fun ask(builder: Notification.Builder, sign: String) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.BAKLAVA) return
    builder.addExtras(Bundle().apply { putBoolean(WISH, true) }).setShortCriticalText(sign)
  }

  /** Android tells it only of a notification, so this makes one that nobody sees. */
  fun state(context: Context): String {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.BAKLAVA) return "missing"
    val sample = Notices.begin(context, "work", "download").setContentTitle("Grabmux").setOngoing(true)
    ask(sample, "")
    if (!sample.build().hasPromotableCharacteristics()) return "missing"
    val manager = context.getSystemService(NotificationManager::class.java)
    return if (manager.canPostPromotedNotifications()) "allowed" else "refused"
  }

  /** Where the user allows it. Some phones have no such page, and then the one for all notifications opens. */
  fun openSettings(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.BAKLAVA) return Notices.openSettings(context)
    val page = Intent(Settings.ACTION_APP_NOTIFICATION_PROMOTION_SETTINGS)
      .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    try {
      context.startActivity(page)
    } catch (_: ActivityNotFoundException) {
      Notices.openSettings(context)
    }
  }
}
