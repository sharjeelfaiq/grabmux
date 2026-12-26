package app.grabmux.engine

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import com.facebook.react.ReactApplication

/**
 * Wakes Grabmux at the time that the user chose for the queue or at the start of a stream, also when it
 * is not open.
 */
internal object QueueAlarm {
  /** Gets whether work may start now. Without the app, an exact alarm opens it behind the other apps. */
  var onAlarm: ((Boolean) -> Unit)? = null

  /** It is time for a reminder. Without the app, a notification is enough. */
  var onReminder: (() -> Unit)? = null

  /** An alarm has opened the app, and the app has not begun or ended the work yet. */
  @Volatile var isOpening = false

  fun canBeExact(context: Context) =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms(context).canScheduleExactAlarms()

  /** Where the user allows exact alarms. */
  fun askForExact(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return
    context.startActivity(
      Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:${context.packageName}"))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
    )
  }

  /**
   * There is only one. Without a time, it is taken back. The title is shown while Grabmux works, and the
   * reminder if Android does not let it.
   */
  fun set(context: Context, at: Double?, title: String, reminder: String, body: String, sound: String?) {
    val intent = Intent(context, AlarmReceiver::class.java)
      .putExtra(TITLE, title)
      .putExtra(REMINDER, reminder)
      .putExtra(BODY, body)
      .putExtra(SOUND, sound)
    val call = PendingIntent.getBroadcast(
      context,
      0,
      intent,
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    val alarms = alarms(context)
    alarms.cancel(call)
    if (at == null) return
    if (canBeExact(context)) alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at.toLong(), call)
    else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at.toLong(), call)
  }

  /** Only shows a notification, so it may be late, and it needs no permission. Without a time, it is taken back. */
  fun setReminder(context: Context, at: Double?, title: String, body: String, sound: String?) {
    val intent = Intent(context, AlarmReceiver::class.java)
      .putExtra(ONLY_REMINDS, true)
      .putExtra(REMINDER, title)
      .putExtra(BODY, body)
      .putExtra(SOUND, sound)
    // The number keeps it apart from the alarm for the queue.
    val call = PendingIntent.getBroadcast(
      context,
      1,
      intent,
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    val alarms = alarms(context)
    alarms.cancel(call)
    if (at != null) alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at.toLong(), call)
  }

  fun ring(context: Context, intent: Intent) {
    fun text(name: String) = intent.getStringExtra(name) ?: ""
    fun remind() = Notices.show(context, text(REMINDER), text(BODY), "queue", intent.getStringExtra(SOUND))
    if (intent.getBooleanExtra(ONLY_REMINDS, false)) {
      onReminder?.let { return it() }
      return remind()
    }
    // Only an exact alarm may start work while another app is in front.
    val isExact = canBeExact(context)
    if (isExact) WorkService.start(context, text(TITLE), "Getting ready", null, null)
    onAlarm?.let { return it(isExact) }
    if (!isExact) return remind()
    isOpening = true
    (context.applicationContext as ReactApplication).reactHost?.start()
    // It takes a few seconds. If the app did not come, nothing may stay behind.
    Handler(Looper.getMainLooper()).postDelayed(
      {
        if (isOpening) WorkService.stop(context)
        isOpening = false
      },
      PATIENCE_MS,
    )
  }

  private fun alarms(context: Context) = context.getSystemService(AlarmManager::class.java)

  private const val PATIENCE_MS = 60_000L
  private const val TITLE = "title"
  private const val REMINDER = "reminder"
  private const val BODY = "body"
  private const val SOUND = "sound"
  private const val ONLY_REMINDS = "onlyReminds"
}

class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) = QueueAlarm.ring(context, intent)
}
