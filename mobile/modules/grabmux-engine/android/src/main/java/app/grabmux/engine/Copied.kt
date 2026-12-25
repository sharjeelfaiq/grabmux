package app.grabmux.engine

import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.Context
import android.os.Build
import android.view.textclassifier.TextClassifier

/**
 * What the user copied in another app. Android tells the user each time an app reads this, so it is
 * read only once for each thing that was copied, and not at all when it cannot be a link.
 */
class Copied(private val context: Context) {
  private val seen = context.getSharedPreferences("copied", Context.MODE_PRIVATE)

  /** Null if there is nothing new. Also while Grabmux is not in front, when Android tells nothing. */
  fun readNew(): String? {
    val clipboard = context.getSystemService(ClipboardManager::class.java) ?: return null
    val description = clipboard.primaryClipDescription ?: return null
    if (description.timestamp == seen.getLong(TIME, 0)) return null
    val text =
      if (canBeLink(description)) clipboard.primaryClip?.getItemAt(0)?.text?.toString() else null
    // Only the time is kept, never what was copied.
    seen.edit().putLong(TIME, description.timestamp).apply()
    return text?.take(MOST)
  }

  private fun canBeLink(description: ClipDescription): Boolean {
    if (!description.hasMimeType("text/*")) return false
    // Password managers mark what they copy.
    if (description.extras?.getBoolean("android.content.extra.IS_SENSITIVE") == true) return false
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
    // Android has already looked for links itself.
    return description.classificationStatus != ClipDescription.CLASSIFICATION_COMPLETE ||
      description.getConfidenceScore(TextClassifier.TYPE_URL) > 0
  }

  private companion object {
    const val TIME = "time"
    const val MOST = 20_000
  }
}
