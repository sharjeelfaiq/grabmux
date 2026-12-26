package app.grabmux.engine

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent

/** Tells the user outside the app that something has ended. */
internal object Notices {
  const val PAGE = "app.grabmux.PAGE"
  private const val CHANNEL = "ended"
  private const val WAITING_CHANNEL = "waiting"
  private const val WAITING = 2
  private var lastId = 2

  fun show(context: Context, title: String, body: String, page: String) {
    val manager = context.getSystemService(NotificationManager::class.java)
    manager.createNotificationChannel(
      NotificationChannel(CHANNEL, "Ended downloads", NotificationManager.IMPORTANCE_DEFAULT),
    )
    val notice = Notification.Builder(context, CHANNEL)
      .setSmallIcon(R.drawable.grabmux_notice)
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(Notification.BigTextStyle().bigText(body))
      .setContentIntent(openApp(context, page))
      .setAutoCancel(true)
      .build()
    // It does nothing if the user allows no notifications.
    manager.notify(++lastId, notice)
  }

  /** It stays while Grabmux waits, also when Android has ended the app. Null takes it away. */
  fun showWaiting(context: Context, text: String?) {
    val manager = context.getSystemService(NotificationManager::class.java)
    if (text == null) return manager.cancel(WAITING)
    manager.createNotificationChannel(
      NotificationChannel(WAITING_CHANNEL, "Planned streams", NotificationManager.IMPORTANCE_LOW),
    )
    val notice = Notification.Builder(context, WAITING_CHANNEL)
      .setSmallIcon(R.drawable.grabmux_notice)
      .setContentTitle("Grabmux waits for a start")
      .setContentText(text)
      .setStyle(Notification.BigTextStyle().bigText(text))
      .setContentIntent(openApp(context, "queue"))
      .setOngoing(true)
      .setShowWhen(false)
      .build()
    manager.notify(WAITING, notice)
  }

  fun openApp(context: Context, page: String): PendingIntent {
    val intent = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent()
    // The flags of a start from the home screen bring back the app as the user left it.
    intent.putExtra(PAGE, page).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return PendingIntent.getActivity(
      context,
      page.hashCode(),
      intent,
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
  }
}
