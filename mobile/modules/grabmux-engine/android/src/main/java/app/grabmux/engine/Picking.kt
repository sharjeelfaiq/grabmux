package app.grabmux.engine

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import java.io.File
import java.io.IOException
import java.util.UUID

/** Android's own pickers. Each one is answered with null when the user goes back without choosing. */
internal class Picking(private val context: Context) {
  private class Question(val promise: Promise, val read: (Uri) -> Any?)

  private var question: Question? = null

  /** What was chosen goes through "read", and the page gets the answer of it. */
  fun ask(activity: Activity, intent: Intent, promise: Promise, read: (Uri) -> Any?) {
    question?.promise?.resolve(null)
    question = Question(promise, read)
    try {
      activity.startActivityForResult(intent, REQUEST)
    } catch (error: Exception) {
      question = null
      promise.reject(CodedException("This phone has no app for choosing files", error))
    }
  }

  fun answer(request: Int, result: Int, data: Intent?) {
    if (request != REQUEST) return
    val (promise, read) = question?.let { it.promise to it.read } ?: return
    question = null
    try {
      promise.resolve(data?.data?.takeIf { result == Activity.RESULT_OK }?.let(read))
    } catch (error: Exception) {
      promise.reject(CodedException(error.message ?: "The choice could not be read", error))
    }
  }

  /** A copy that the app deletes after reading. The size is limited, because any file can be chosen. */
  fun copy(uri: Uri): String {
    val target = File(context.cacheDir, "picked-${UUID.randomUUID()}")
    val source = context.contentResolver.openInputStream(uri) ?: throw IOException("The file could not be opened")
    source.use { input ->
      target.outputStream().use { output ->
        val buffer = ByteArray(64 * 1024)
        var bytes = 0
        while (bytes <= MOST_BYTES) {
          val read = input.read(buffer)
          if (read < 0) break
          output.write(buffer, 0, read)
          bytes += read
        }
      }
    }
    return target.path
  }

  companion object {
    private const val REQUEST = 7301
    private const val MOST_BYTES = 2 * 1024 * 1024
    val FOLDER = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
    val FILE: Intent = Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
  }
}
