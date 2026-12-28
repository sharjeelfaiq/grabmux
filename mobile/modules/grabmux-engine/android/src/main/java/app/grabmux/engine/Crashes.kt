package app.grabmux.engine

import android.content.Context
import java.io.File
import org.json.JSONObject

/**
 * Notes a crash of the Kotlin code or of Android's own code in the app, in the file that
 * shared/src/backend/problems/crashes.ts reads. Only the kind of the error and the places in the code are kept,
 * because a message can name a file or a folder.
 */
internal object Crashes {
  private const val MOST_FRAMES = 12
  private var isWatching = false

  fun watch(context: Context) {
    if (isWatching) return
    isWatching = true
    val file = File(context.filesDir, "crashes.jsonl")
    val version = context.packageManager.getPackageInfo(context.packageName, 0).versionName
    val before = Thread.getDefaultUncaughtExceptionHandler()
    Thread.setDefaultUncaughtExceptionHandler { thread, error ->
      // The app ends in any case, so a second error here must not hide the first one.
      runCatching {
        val crash = JSONObject()
          .put("at", System.currentTimeMillis())
          .put("version", version ?: "")
          .put("where", "system")
          .put("text", describe(error))
        file.appendText("$crash\n")
      }
      before?.uncaughtException(thread, error)
    }
  }

  private fun describe(error: Throwable): String {
    val kinds = generateSequence(error) { it.cause }.take(4).map { it.javaClass.name }
    val frames = error.stackTrace.take(MOST_FRAMES)
      .map { "  ${it.className}.${it.methodName} ${it.fileName}:${it.lineNumber}" }
    return (listOf(kinds.joinToString(", because of ")) + frames).joinToString("\n")
  }
}
