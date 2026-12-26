package app.grabmux.engine

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.provider.Settings

/** Tells the user outside the app that something has ended. */
internal object Notices {
  const val PAGE = "app.grabmux.PAGE"
  private const val WAITING_CHANNEL = "waiting"
  private const val WAITING = 2
  private var lastId = 2

  /** The sound is a name of Sounds, or null for a silent one. */
  fun show(context: Context, title: String, body: String, page: String, sound: String?) {
    val manager = context.getSystemService(NotificationManager::class.java)
    // A sound would disturb what is heard now.
    val heard = sound.takeUnless { Listening.isHeard }
    val notice = Notification.Builder(context, Sounds.category(context, heard))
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

  /** Where the user chooses the sound of each category, or none. */
  fun openSettings(context: Context) = context.startActivity(
    Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
      .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
  )

  /** Without a page, the app comes back as it was. */
  fun openApp(context: Context, page: String?): PendingIntent {
    val intent = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent()
    // The flags of a start from the home screen bring back the app as the user left it.
    page?.let { intent.putExtra(PAGE, it) }
    intent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return PendingIntent.getActivity(
      context,
      page.hashCode(),
      intent,
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
  }
}
