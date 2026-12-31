package app.grabmux.engine

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import java.io.File
import java.io.IOException
import java.util.UUID

/** Android's own pickers. Each one is answered with null when the user goes back without choosing. */
internal class Picking(private val context: Context, private val request: Int = REQUEST) {
  private class Question(val promise: Promise, val read: (List<Uri>) -> Any?)

  private var question: Question? = null

  /** What was chosen goes through "read", and the page gets the answer of it. */
  fun ask(activity: Activity, intent: Intent, promise: Promise, read: (Uri) -> Any?) =
    askForSeveral(activity, intent, promise) { read(it.first()) }

  /** The same where the user can choose more than one. */
  fun askForSeveral(activity: Activity, intent: Intent, promise: Promise, read: (List<Uri>) -> Any?) {
    question?.promise?.resolve(null)
    question = Question(promise, read)
    try {
      activity.startActivityForResult(intent, request)
    } catch (error: Exception) {
      question = null
      promise.reject(CodedException("This phone has no app for choosing files", error))
    }
  }

  fun answer(request: Int, result: Int, data: Intent?) {
    if (request != this.request) return
    val (promise, read) = question?.let { it.promise to it.read } ?: return
    question = null
    try {
      promise.resolve(filesIn(data).takeIf { result == Activity.RESULT_OK && it.isNotEmpty() }?.let(read))
    } catch (error: Exception) {
      promise.reject(CodedException(error.message ?: "The choice could not be read", error))
    }
  }

  /** Android puts several into another place than a single one. */
  private fun filesIn(data: Intent?): List<Uri> {
    val several = data?.clipData?.let { clip -> List(clip.itemCount) { clip.getItemAt(it).uri }.filterNotNull() }
    return several.orEmpty().ifEmpty { listOfNotNull(data?.data) }
  }

  /** A copy that the app deletes after reading. The size is limited, because any file can be chosen. */
  fun copy(uri: Uri, most: Int = MOST_BYTES): String {
    val target = File(context.cacheDir, "picked-${UUID.randomUUID()}")
    val source = context.contentResolver.openInputStream(uri) ?: throw IOException("The file could not be opened")
    source.use { input ->
      target.outputStream().use { output ->
        val buffer = ByteArray(64 * 1024)
        var bytes = 0
        while (bytes <= most) {
          val read = input.read(buffer)
          if (read < 0) break
          output.write(buffer, 0, read)
          bytes += read
        }
      }
    }
    return target.path
  }

  /** A copy to read, and the file itself, in case the user wants it deleted. */
  fun chosen(uri: Uri): Map<String, String> =
    mapOf("path" to copy(uri), "uri" to uri.toString(), "name" to (nameOf(uri) ?: "cookies.txt"))

  /** The name and the text of a file. */
  fun text(uri: Uri, most: Int): Map<String, String> {
    val file = File(copy(uri, most))
    try {
      if (file.length() > most) throw IOException("The file is too large")
      return mapOf("name" to (nameOf(uri) ?: "Links.txt"), "text" to decode(file.readBytes()))
    } finally {
      file.delete()
    }
  }

  /** One that another app shared. */
  fun shared(address: String, most: Int): Map<String, String> = text(outside(address), most)

  /** Only the files of other apps, never a path inside this app. */
  fun outside(address: String): Uri {
    val uri = Uri.parse(address)
    // Android leaves out the number of a user before the name, as in "0@app.grabmux", and opens the same file.
    val isOwn = uri.authority.orEmpty().substringAfterLast('@').startsWith(context.packageName)
    if (uri.scheme != "content" || isOwn) throw IOException("Only files of other apps can be opened")
    return uri
  }

  private fun nameOf(uri: Uri): String? {
    val columns = arrayOf(OpenableColumns.DISPLAY_NAME)
    return context.contentResolver.query(uri, columns, null, null, null)?.use {
      if (it.moveToFirst()) it.getString(0) else null
    }
  }

  /** The same as decodeText in shared/src/facts/saved/link-file.ts, because Hermes knows only UTF-8. */
  private fun decode(bytes: ByteArray): String {
    val mark = bytes.take(2).map { it.toInt() and 0xff }
    return when (mark) {
      listOf(0xff, 0xfe), listOf(0xfe, 0xff) -> String(bytes, Charsets.UTF_16)
      else -> String(bytes, Charsets.UTF_8)
    }
  }

  fun write(uri: Uri, text: String): Boolean {
    val target = context.contentResolver.openOutputStream(uri, "wt") ?: throw IOException("The file could not be opened")
    target.use { it.write(text.toByteArray()) }
    return true
  }

  companion object {
    private const val REQUEST = 7301
    private const val MOST_BYTES = 2 * 1024 * 1024
    fun newFile(name: String): Intent = Intent(Intent.ACTION_CREATE_DOCUMENT)
      .addCategory(Intent.CATEGORY_OPENABLE).setType(if (name.endsWith(".txt")) "text/plain" else "application/json").putExtra(Intent.EXTRA_TITLE, name)
    val FOLDER = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
    val FILE: Intent = Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
    val FILES: Intent = Intent(FILE).putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
  }
}
