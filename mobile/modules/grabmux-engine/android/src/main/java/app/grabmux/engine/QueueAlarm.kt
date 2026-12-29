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
import org.json.JSONObject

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
    val words = mapOf(TITLE to title, REMINDER to reminder, BODY to body, SOUND to sound)
    Remembered(context, "queue").keep(at?.toLong(), words)
    setQueue(context, at?.toLong(), words)
  }

  private fun setQueue(context: Context, at: Long?, words: Map<String, String?>) {
    val call = callFor(context, 0, words, false)
    val alarms = alarms(context)
    alarms.cancel(call)
    if (at == null) return
    if (canBeExact(context)) alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, call)
    else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, call)
  }

  /** Only shows a notification, so it may be late, and it needs no permission. Without a time, it is taken back. */
  fun setReminder(context: Context, at: Double?, title: String, body: String, sound: String?) {
    val words = mapOf(REMINDER to title, BODY to body, SOUND to sound)
    Remembered(context, "reminder").keep(at?.toLong(), words)
    setReminder(context, at?.toLong(), words)
  }

  private fun setReminder(context: Context, at: Long?, words: Map<String, String?>) {
    // The number keeps it apart from the alarm for the queue.
    val call = callFor(context, 1, words, true)
    val alarms = alarms(context)
    alarms.cancel(call)
    if (at != null) alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, call)
  }

  private fun callFor(context: Context, number: Int, words: Map<String, String?>, onlyReminds: Boolean): PendingIntent {
    val intent = Intent(context, AlarmReceiver::class.java).putExtra(ONLY_REMINDS, onlyReminds)
    for ((name, text) in words) intent.putExtra(name, text)
    val flags = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    return PendingIntent.getBroadcast(context, number, intent, flags)
  }

  /** Android forgets all alarms when the phone is switched off. */
  fun setAgain(context: Context) {
    Remembered(context, "reminder").read()?.let { (at, words) -> setReminder(context, at, words) }
    val queue = Remembered(context, "queue")
    val (at, words) = queue.read() ?: return
    if (at > System.currentTimeMillis()) return setQueue(context, at, words)
    // The time has passed while the phone was off. Then the user decides.
    queue.keep(null, words)
    Notices.show(context, words[REMINDER] ?: "", words[BODY] ?: "", "queue", words[SOUND])
  }

  fun ring(context: Context, intent: Intent) {
    fun text(name: String) = intent.getStringExtra(name) ?: ""
    fun remind() = Notices.show(context, text(REMINDER), text(BODY), "queue", intent.getStringExtra(SOUND))
    val onlyReminds = intent.getBooleanExtra(ONLY_REMINDS, false)
    Remembered(context, if (onlyReminds) "reminder" else "queue").keep(null, emptyMap())
    if (onlyReminds) {
      onReminder?.let { return it() }
      return remind()
    }
    // Only an exact alarm may start work while another app is in front.
    val isExact = canBeExact(context)
    if (isExact) WorkService.start(context, WorkFacts().apply { title = text(TITLE); text = "Getting ready" })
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

/** One alarm, for the time after a restart of the phone. */
private class Remembered(context: Context, private val name: String) {
  private val file = context.getSharedPreferences("alarms", Context.MODE_PRIVATE)

  fun keep(at: Long?, words: Map<String, String?>) {
    val text = JSONObject().put("at", at).put("words", JSONObject(words.filterValues { it != null })).toString()
    file.edit().putString(name, text.takeIf { at != null }).apply()
  }

  fun read(): Pair<Long, Map<String, String?>>? {
    val kept = JSONObject(file.getString(name, null) ?: return null)
    val words = kept.getJSONObject("words")
    return kept.getLong("at") to words.keys().asSequence().associateWith { words.getString(it) }
  }
}

/** The phone was restarted, or Grabmux has a new version. */
class RestartReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action in listOf(Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED)) {
      QueueAlarm.setAgain(context)
    }
  }
}

class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) = QueueAlarm.ring(context, intent)
}
