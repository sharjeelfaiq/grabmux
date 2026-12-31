package app.grabmux.engine

import android.content.ContentResolver
import android.provider.MediaStore

/**
 * A name for a file when others have it already. Android itself finds "name.mp4" and then "name (1).mp4" to
 * "name (31).mp4". After these 32 it refuses, and the numbers from 32 on have to come from here.
 */
internal class FreeNames(private val resolver: ContentResolver) {
  /** Beginning with the name itself, then without those that Grabmux has used in this folder of Downloads. */
  fun inDownloads(folder: String, name: String, from: Int = ANDROIDS_OWN): Sequence<String> =
    sequenceOf(name) + numbered(name, from).filterNot { isInDownloads(folder, it) }

  private fun isInDownloads(folder: String, name: String): Boolean =
    resolver.query(
      MediaStore.Downloads.EXTERNAL_CONTENT_URI,
      arrayOf(MediaStore.Downloads._ID),
      "${MediaStore.Downloads.DISPLAY_NAME} = ? AND ${MediaStore.Downloads.RELATIVE_PATH} = ?",
      arrayOf(name, "$folder/"),
      null,
    )?.use { it.count > 0 } ?: false

  /**
   * The same for a folder that the user chose. The app that manages it tells no reason when it refuses, so other names
   * are tried only if this one is there.
   */
  fun <T : Any> inFolder(name: String, namesThere: () -> List<String>, make: (String) -> T?): T? {
    make(name)?.let { return it }
    // A phone's own storage makes no difference between large and small letters.
    val taken = namesThere().mapTo(mutableSetOf()) { it.lowercase() }
    if (name.lowercase() !in taken) return null
    return numbered(name, ANDROIDS_OWN).filterNot { it.lowercase() in taken }.take(TRIES).firstNotNullOfOrNull(make)
  }

  private fun numbered(name: String, from: Int): Sequence<String> {
    val stem = name.substringBeforeLast('.')
    val ending = name.removePrefix(stem)
    return (from..MOST_COPIES).asSequence().map { "$stem ($it)$ending" }
  }

  private companion object {
    const val ANDROIDS_OWN = 32
    const val MOST_COPIES = 500
    const val TRIES = 3
  }
}
