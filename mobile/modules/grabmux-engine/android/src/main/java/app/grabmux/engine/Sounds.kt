package app.grabmux.engine

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.Ringtone
import android.media.RingtoneManager
import android.net.Uri
import android.provider.Settings

/**
 * The two sounds of shared/sounds/, and the categories of notifications that they belong to. The user can
 * choose another sound for each category in Android's settings, or none, and Grabmux follows that.
 */
internal object Sounds {
  /** The id is the name of the sound in shared/src/facts/app/sounds.ts. */
  private class Category(val id: String, val name: String, val about: String, val file: String?)

  private val SILENT = Category("news", "Other news", "What needs nobody, without a sound", null)
  private val CATEGORIES = listOf(
    Category("saved", "Saved", "A download, a recording or the queue was saved", "grabmux_saved"),
    Category("needs-you", "Needs you", "Something was not saved, or waits for you", "grabmux_needs_you"),
    SILENT,
  )

  /** Until version 1.1.0 there was only this one. Android lets no app change the sound of a category. */
  private const val OLD = "ended"

  /** Kept, because Android stops a sound that nobody knows any more. */
  private var playing: Ringtone? = null

  /** Makes the categories if they are not there. Answers with the one for this sound. */
  fun category(context: Context, sound: String?): String {
    val manager = manager(context)
    val old = manager.getNotificationChannel(OLD)
    for (category in CATEGORIES) {
      if (manager.getNotificationChannel(category.id) == null) {
        manager.createNotificationChannel(create(context, category, old))
      }
    }
    if (old != null) manager.deleteNotificationChannel(OLD)
    return (CATEGORIES.find { it.id == sound } ?: SILENT).id
  }

  /** While Grabmux is in front, no notification is needed. It never stops what else is playing. */
  fun play(context: Context, sound: String) {
    if (isQuiet(context)) return
    val category = manager(context).getNotificationChannel(category(context, sound)) ?: return
    if (category.importance < NotificationManager.IMPORTANCE_DEFAULT) return
    val file = category.sound ?: return
    val ringtone = RingtoneManager.getRingtone(context, file) ?: return
    ringtone.audioAttributes = category.audioAttributes ?: FOR_NOTIFICATIONS
    synchronized(this) {
      playing?.stop()
      playing = ringtone
    }
    ringtone.play()
  }

  /** A notification would be silent now too: on Do not disturb, on a phone without its ringer, and in a call. */
  private fun isQuiet(context: Context): Boolean {
    val audio = context.getSystemService(AudioManager::class.java)
    return audio.mode != AudioManager.MODE_NORMAL ||
      audio.ringerMode != AudioManager.RINGER_MODE_NORMAL ||
      manager(context).currentInterruptionFilter != NotificationManager.INTERRUPTION_FILTER_ALL
  }

  private fun create(context: Context, category: Category, old: NotificationChannel?): NotificationChannel {
    val usual =
      if (category.file == null) NotificationManager.IMPORTANCE_LOW else NotificationManager.IMPORTANCE_DEFAULT
    // What the user had chosen for the old one holds for those that replace it.
    val chosen = old?.importance?.takeIf { it != NotificationManager.IMPORTANCE_DEFAULT }
    val importance = if (category.file == null) minOf(usual, chosen ?: usual) else chosen ?: usual
    return NotificationChannel(category.id, category.name, importance).apply {
      description = category.about
      if (old?.shouldVibrate() == true) enableVibration(true)
      if (category.file == null) return@apply
      val isOwnChoice = old != null && old.sound != Settings.System.DEFAULT_NOTIFICATION_URI
      setSound(if (isOwnChoice) old?.sound else address(context, category.file), FOR_NOTIFICATIONS)
    }
  }

  /** By its name, because the numbers of such files change with each version. */
  private fun address(context: Context, file: String) =
    Uri.parse("android.resource://${context.packageName}/raw/$file")

  private fun manager(context: Context) = context.getSystemService(NotificationManager::class.java)

  private val FOR_NOTIFICATIONS = AudioAttributes.Builder()
    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
    .build()
}
