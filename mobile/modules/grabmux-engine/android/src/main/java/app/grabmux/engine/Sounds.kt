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
 * The sounds of shared/sounds/ and those of the phone, and the categories of notifications that they belong to.
 * Android lets no app change the sound of a category. So another choice needs a new category, which takes over
 * everything else that the user has set for the old one. A sound that they have set there themselves stays,
 * until they press another one in Grabmux.
 */
internal object Sounds {
  /** The id is the name of the sound in shared/src/facts/app/sounds.ts, and each new category adds a number to it. */
  private class Meaning(val id: String, val name: String, val about: String)

  private val MEANINGS = listOf(
    Meaning("saved", "Completed", "A download, a recording or the queue was saved"),
    Meaning("needs-you", "Failed", "Something was not saved, or Grabmux needs you"),
  )
  private const val SILENT = "news"

  /** Until version 1.1.0 there was only this one. */
  private const val FIRST = "ended"

  /** Before the name of a sound of the phone, as in sounds.ts. */
  private const val OF_DEVICE = "device/"
  private const val CHOICE = "choice"

  /** Kept, because Android stops a sound that nobody knows any more. */
  private var playing: Ringtone? = null

  /** The category for this sound, or the silent one. It is made if it is not there. */
  @Synchronized
  fun category(context: Context, sound: String?): String {
    update(context, choice(context), false)
    val meaning = MEANINGS.find { it.id == sound } ?: return SILENT
    return current(manager(context), meaning)?.id ?: SILENT
  }

  @Synchronized
  fun apply(context: Context, choice: String, isPressed: Boolean) {
    memory(context).edit().putString(CHOICE, choice).apply()
    update(context, choice, isPressed)
  }

  /** While Grabmux is in front, no notification is needed. It never stops what else is playing. */
  fun play(context: Context, sound: String, choice: String?) {
    if (silence(context) != null) return
    val category = manager(context).getNotificationChannel(category(context, sound)) ?: return
    val isHeard = category.importance >= NotificationManager.IMPORTANCE_DEFAULT
    val file = (if (choice != null) address(context, choice, sound) else category.sound.takeIf { isHeard }) ?: return
    val ringtone = RingtoneManager.getRingtone(context, file) ?: return
    ringtone.audioAttributes = category.audioAttributes ?: FOR_NOTIFICATIONS
    synchronized(this) {
      playing?.stop()
      playing = ringtone
    }
    ringtone.play()
  }

  /** What the list in Settings has to know. */
  @Synchronized
  fun look(context: Context): Map<String, Any?> {
    update(context, choice(context), false)
    val outside = MEANINGS.mapNotNull { meaning ->
      val category = current(manager(context), meaning) ?: return@mapNotNull null
      val isSilent = category.sound == null || category.importance < NotificationManager.IMPORTANCE_DEFAULT
      if (!isSilent && !isOwnChoice(context, category, meaning)) return@mapNotNull null
      mapOf("sound" to meaning.id, "name" to if (isSilent) null else nameOf(context, category.sound))
    }
    val device = onPhone(context).map { it.first }.distinct()
    return mapOf("device" to device, "outside" to outside, "silence" to silence(context))
  }

  /** Why a notification would be silent now, or null. */
  private fun silence(context: Context): String? {
    val audio = context.getSystemService(AudioManager::class.java)
    return when {
      audio.mode != AudioManager.MODE_NORMAL -> "call"
      manager(context).currentInterruptionFilter != NotificationManager.INTERRUPTION_FILTER_ALL -> "do-not-disturb"
      audio.ringerMode != AudioManager.RINGER_MODE_NORMAL -> "ringer"
      audio.getStreamVolume(AudioManager.STREAM_NOTIFICATION) == 0 -> "volume"
      else -> null
    }
  }

  /** Makes the categories that are missing or have another sound than the chosen one. */
  private fun update(context: Context, choice: String, isPressed: Boolean) {
    val manager = manager(context)
    val first = manager.getNotificationChannel(FIRST)
    if (manager.getNotificationChannel(SILENT) == null) manager.createNotificationChannel(silent(first))
    for (meaning in MEANINGS) {
      val old = current(manager, meaning)
      val from = old ?: first
      val wanted = address(context, choice, meaning.id)
      val isKept = !isPressed && from != null && isOwnChoice(context, from, meaning)
      val isReady = old != null && old.id != meaning.id && (isKept || old.sound == wanted)
      if (isReady) continue
      manager.createNotificationChannel(create(meaning, from, if (isKept) from?.sound else wanted))
      memory(context).edit().putString(meaning.id, wanted.toString()).apply()
      if (old != null) manager.deleteNotificationChannel(old.id)
    }
    if (first != null) manager.deleteNotificationChannel(FIRST)
  }

  private fun current(manager: NotificationManager, meaning: Meaning): NotificationChannel? =
    manager.notificationChannels.filter { it.id.startsWith("${meaning.id}.") }.maxByOrNull { it.id }
      ?: manager.getNotificationChannel(meaning.id)

  /** Whether the user has set this sound in Android. Then it is not the one that Grabmux gave to the category. */
  private fun isOwnChoice(context: Context, category: NotificationChannel, meaning: Meaning): Boolean {
    val given = when (category.id) {
      FIRST -> Settings.System.DEFAULT_NOTIFICATION_URI.toString()
      // Only test versions had it, with a file that is not there any more.
      meaning.id -> "android.resource://${context.packageName}/raw/grabmux_${meaning.id.replace('-', '_')}"
      else -> memory(context).getString(meaning.id, null)
    }
    return category.sound?.toString() != given
  }

  private fun create(meaning: Meaning, old: NotificationChannel?, sound: Uri?): NotificationChannel {
    // An id that was used before would bring back what the old category had.
    val id = "${meaning.id}.${System.currentTimeMillis()}"
    val importance = old?.importance ?: NotificationManager.IMPORTANCE_DEFAULT
    return NotificationChannel(id, meaning.name, importance).apply {
      description = meaning.about
      setSound(sound, FOR_NOTIFICATIONS)
      if (old == null) return@apply
      vibrationPattern = old.vibrationPattern
      enableVibration(old.shouldVibrate())
      enableLights(old.shouldShowLights())
      setShowBadge(old.canShowBadge())
      lockscreenVisibility = old.lockscreenVisibility
    }
  }

  private fun silent(first: NotificationChannel?): NotificationChannel {
    val importance = minOf(NotificationManager.IMPORTANCE_LOW, first?.importance ?: NotificationManager.IMPORTANCE_LOW)
    return NotificationChannel(SILENT, "Other news", importance).apply {
      description = "What needs nobody, without a sound"
    }
  }

  /** The file of a choice. What this phone does not have is the default. */
  private fun address(context: Context, choice: String, sound: String): Uri {
    if (choice.startsWith(OF_DEVICE)) {
      val name = choice.removePrefix(OF_DEVICE)
      onPhone(context).find { it.first == name }?.let { return it.second }
    }
    return own(context, choice, sound) ?: checkNotNull(own(context, default(context), sound))
  }

  /** By its name, because the numbers of such files change with each version. */
  private fun own(context: Context, id: String, sound: String): Uri? {
    val file = "grabmux_${id}_$sound".replace('-', '_')
    val isThere = Regex("[a-z_]+").matches(file) &&
      context.resources.getIdentifier(file, "raw", context.packageName) != 0
    return if (isThere) Uri.parse("android.resource://${context.packageName}/raw/$file") else null
  }

  /** The notification sounds of the phone, which Android shows without a permission. */
  private fun onPhone(context: Context): List<Pair<String, Uri>> = try {
    val manager = RingtoneManager(context).apply { setType(RingtoneManager.TYPE_NOTIFICATION) }
    manager.cursor.use { found ->
      buildList {
        while (found.moveToNext()) {
          val name = found.getString(RingtoneManager.TITLE_COLUMN_INDEX)
          val file = manager.getRingtoneUri(found.position)
          if (!name.isNullOrBlank() && file != null) add(name to file)
        }
      }
    }
  } catch (_: RuntimeException) {
    // Some makers have changed this part of Android.
    emptyList()
  }

  private fun nameOf(context: Context, sound: Uri): String =
    RingtoneManager.getRingtone(context, sound)?.getTitle(context) ?: "Another sound"

  private fun default(context: Context) = context.getString(R.string.grabmux_default_sound)

  private fun choice(context: Context) = memory(context).getString(CHOICE, null) ?: default(context)

  /** Kept here too, because alarms notify while the rest of Grabmux is not running. */
  private fun memory(context: Context) = context.getSharedPreferences("sounds", Context.MODE_PRIVATE)

  private fun manager(context: Context) = context.getSystemService(NotificationManager::class.java)

  private val FOR_NOTIFICATIONS = AudioAttributes.Builder()
    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
    .build()
}
