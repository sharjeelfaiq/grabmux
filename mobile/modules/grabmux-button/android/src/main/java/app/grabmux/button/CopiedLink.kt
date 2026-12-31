package app.grabmux.button

import android.accessibilityservice.AccessibilityService
import android.content.ClipboardManager
import android.content.Context
import android.graphics.PixelFormat
import android.view.View
import android.view.WindowManager
import android.view.WindowManager.LayoutParams
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.delay
import kotlinx.coroutines.withTimeoutOrNull

/**
 * What was copied since the tap. Android shows it only to the app whose window has the focus, so a window that nobody sees
 * takes the focus for a moment. Android tells the user about it, as each time.
 */
internal class CopiedLink(private val service: AccessibilityService) {
  /** Null when nothing new was copied. An older text is not even read. */
  suspend fun since(time: Long): String? {
    val focus = CompletableDeferred<Unit>()
    val unseen = object : View(service) {
      override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) focus.complete(Unit)
      }
    }
    val windows = service.getSystemService(WindowManager::class.java)
    val place = LayoutParams(
      1, 1, LayoutParams.TYPE_ACCESSIBILITY_OVERLAY, LayoutParams.FLAG_NOT_TOUCH_MODAL, PixelFormat.TRANSLUCENT,
    )
    windows.addView(unseen, place)
    try {
      return withTimeoutOrNull(LONGEST_MS) {
        focus.await()
        var text: String? = null
        while (text == null) {
          text = newText(time)
          if (text == null) delay(EVERY_MS)
        }
        text
      }
    } finally {
      windows.removeViewImmediate(unseen)
    }
  }

  private fun newText(time: Long): String? {
    val clipboard = service.getSystemService(ClipboardManager::class.java)
    val about = clipboard.primaryClipDescription ?: return null
    if (about.timestamp < time || !about.hasMimeType("text/*")) return null
    val text = clipboard.primaryClip?.getItemAt(0)?.text ?: return ""
    // Grabmux would offer it once more when the user opens it, see Copied.kt.
    service.getSharedPreferences("copied", Context.MODE_PRIVATE).edit().putLong("time", about.timestamp).apply()
    return text.take(MOST).toString()
  }

  private companion object {
    const val EVERY_MS = 80L
    /** Some apps ask their server for a short link first. */
    const val LONGEST_MS = 3000L
    const val MOST = 4000
  }
}
