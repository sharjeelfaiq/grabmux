package app.grabmux.engine

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.drawable.Icon
import android.net.Uri
import android.provider.Settings
import android.util.Base64
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

/** The one video that a notice is about. */
class NoticeVideo : Record {
  @Field var id: String = ""
  /** Written as base64. */
  @Field var picture: String? = null
  /** What the first button asks of the app, and its word. */
  @Field var press: String? = null
  @Field var word: String = ""
  /** The saved file, which the second button hands to other apps. */
  @Field var address: String? = null
  @Field var type: String = ""
}

/** Tells the user outside the app that something has ended. */
internal object Notices {
  const val PAGE = "app.grabmux.PAGE"
  /** A dark tone of the yellow, because Android draws it on white and on nearly black. */
  const val COLOUR = 0xFFB07F00.toInt()
  private const val WAITING_CHANNEL = "waiting"
  private const val WAITING = 2
  /** Videos have names instead of numbers of their own, and what they have in common has this one. */
  private const val VIDEOS = 3
  private const val GROUP = "videos"
  /** As high as the largest place that Android has for it. */
  private const val MOST_HEIGHT = 192
  private var lastId = VIDEOS

  /** The sound is a name of Sounds, or null for a silent one. */
  fun show(context: Context, title: String, body: String, page: String, sound: String?, video: NoticeVideo? = null) {
    val manager = context.getSystemService(NotificationManager::class.java)
    // A sound would disturb what is heard now.
    val heard = sound.takeUnless { Listening.isHeard }
    val notice = begin(context, Sounds.category(context, heard), page)
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(Notification.BigTextStyle().bigText(body))
      .setAutoCancel(true)
    // It does nothing if the user allows no notifications.
    if (video == null) return manager.notify(++lastId, notice.build())
    pictureOf(video.picture)?.let(notice::setLargeIcon)
    val name = "video ${video.id}"
    video.press?.let { notice.addAction(button(context, video.word, askApp(context, it, name))) }
    video.address?.let { notice.addAction(button(context, "Share", share(context, Uri.parse(it), video.type, name))) }
    manager.notify(name, VIDEOS, notice.setGroup(GROUP).setGroupAlertBehavior(Notification.GROUP_ALERT_CHILDREN).build())
    // Android shows it only when there are several.
    val all = begin(context, Sounds.category(context, null), "download")
      .setContentTitle("Downloads")
      .setGroup(GROUP)
      .setGroupSummary(true)
      .setGroupAlertBehavior(Notification.GROUP_ALERT_CHILDREN)
      .setAutoCancel(true)
    manager.notify(VIDEOS, all.build())
  }

  /** A button was pressed. Android takes a notice away by itself only after a press beside its buttons. */
  fun remove(context: Context, name: String) {
    val manager = context.getSystemService(NotificationManager::class.java)
    manager.cancel(name, VIDEOS)
    if (manager.activeNotifications.none { it.id == VIDEOS && it.tag != null && it.tag != name }) manager.cancel(VIDEOS)
  }

  /** What all of them have. On the lock screen, Android shows no more than the user allows there. */
  fun begin(context: Context, channel: String, page: String?): Notification.Builder =
    Notification.Builder(context, channel)
      .setSmallIcon(R.drawable.grabmux_notice)
      .setColor(COLOUR)
      .setVisibility(Notification.VISIBILITY_PRIVATE)
      .setContentIntent(openApp(context, page))

  fun button(context: Context, word: String, press: PendingIntent): Notification.Action =
    Notification.Action.Builder(Icon.createWithResource(context, R.drawable.grabmux_notice), word, press).build()

  /** Null without a picture. Each change of a notification carries it to Android again, so it is small. */
  fun pictureOf(base64: String?): Bitmap? {
    val bytes = try {
      Base64.decode(base64 ?: return null, Base64.DEFAULT)
    } catch (_: IllegalArgumentException) {
      return null
    }
    val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(bytes, 0, bytes.size, size)
    val smaller = BitmapFactory.Options().apply { inSampleSize = maxOf(1, size.outHeight / MOST_HEIGHT) }
    return BitmapFactory.decodeByteArray(bytes, 0, bytes.size, smaller)
  }

  /** It stays while Grabmux waits, also when Android has ended the app. Null takes it away. */
  fun showWaiting(context: Context, text: String?) {
    val manager = context.getSystemService(NotificationManager::class.java)
    if (text == null) return manager.cancel(WAITING)
    manager.createNotificationChannel(
      NotificationChannel(WAITING_CHANNEL, "Planned streams", NotificationManager.IMPORTANCE_LOW),
    )
    val notice = begin(context, WAITING_CHANNEL, "queue")
      .setContentTitle("Grabmux waits for a start")
      .setContentText(text)
      .setStyle(Notification.BigTextStyle().bigText(text))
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
    return activity(context, page.hashCode(), intent)
  }

  /** No other app can ask for this, because it can start a download. */
  private fun askApp(context: Context, press: String, name: String) = activity(
    context,
    name.hashCode(),
    ShortcutActivity.intent(context, press).putExtra(ShortcutActivity.NOTICE, name),
  )

  /** Android's own list of apps, straight from the notification. */
  private fun share(context: Context, file: Uri, type: String, name: String) =
    activity(context, name.hashCode(), Saving.sharing(listOf(file), type))

  private fun activity(context: Context, number: Int, intent: Intent) = PendingIntent.getActivity(
    context,
    number,
    intent,
    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
  )
}
