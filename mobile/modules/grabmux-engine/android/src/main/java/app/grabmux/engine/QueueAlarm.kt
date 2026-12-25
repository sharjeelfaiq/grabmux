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

/** Wakes Grabmux at the time that the user chose for the queue, also when it is not open. */
internal object QueueAlarm {
  /** Gets whether work may start now. Without the app, an exact alarm opens it behind the other apps. */
  var onAlarm: ((Boolean) -> Unit)? = null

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

  /** There is only one. Null takes it back. */
  fun set(context: Context, at: Double?) {
    val alarm = PendingIntent.getBroadcast(
      context,
      0,
      Intent(context, AlarmReceiver::class.java),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    val alarms = alarms(context)
    alarms.cancel(alarm)
    if (at == null) return
    if (canBeExact(context)) alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at.toLong(), alarm)
    else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at.toLong(), alarm)
  }

  fun ring(context: Context) {
    // Only an exact alarm may start work while another app is in front.
    val isExact = canBeExact(context)
    if (isExact) WorkService.start(context, "The queue starts", "Getting ready", null, null)
    onAlarm?.let { return it(isExact) }
    if (!isExact) return remind(context)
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

  fun remind(context: Context) =
    Notices.show(context, "Your queue can start now", "Open Grabmux and press Start now.", "queue")

  private fun alarms(context: Context) = context.getSystemService(AlarmManager::class.java)

  private const val PATIENCE_MS = 60_000L
}

class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) = QueueAlarm.ring(context)
}
