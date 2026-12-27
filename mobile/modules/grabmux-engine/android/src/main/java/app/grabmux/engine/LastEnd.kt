package app.grabmux.engine

import android.app.ActivityManager
import android.app.ApplicationExitInfo
import android.content.Context
import android.os.Build

/** How the app ended the last time. Android tells it from version 11 on. */
internal object LastEnd {
  /** When, and "system", "crash" or "unknown". Null if Android does not know. */
  fun read(context: Context): Map<String, Any>? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return null
    val ends = context.getSystemService(ActivityManager::class.java)
      .getHistoricalProcessExitReasons(context.packageName, 0, 5)
    // Programs that the app starts may be listed too.
    val last = ends.firstOrNull { it.processName == context.packageName } ?: return null
    return mapOf("at" to last.timestamp.toDouble(), "by" to by(last.reason))
  }

  private fun by(reason: Int) = when (reason) {
    ApplicationExitInfo.REASON_CRASH,
    ApplicationExitInfo.REASON_CRASH_NATIVE,
    ApplicationExitInfo.REASON_ANR,
    ApplicationExitInfo.REASON_INITIALIZATION_FAILURE,
    -> "crash"
    ApplicationExitInfo.REASON_LOW_MEMORY,
    ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE,
    ApplicationExitInfo.REASON_SIGNALED,
    ApplicationExitInfo.REASON_OTHER,
    -> "system"
    // The user stopped it, an update was installed, or a permission was changed.
    else -> "unknown"
  }
}
