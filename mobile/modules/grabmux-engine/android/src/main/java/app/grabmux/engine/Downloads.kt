package app.grabmux.engine

import android.content.ContentValues
import android.content.Context
import android.os.Environment
import android.provider.MediaStore
import java.io.File
import java.io.IOException

/** Finished videos go to the phone's Downloads. Android asks no permission for an app's own files. */
internal class Downloads(private val context: Context) {
  private val resolver get() = context.contentResolver

  /** Android itself changes the name if there is such a file already. Answers with the address. */
  fun save(source: File, name: String, type: String): Map<String, String> {
    val values = ContentValues().apply {
      put(MediaStore.Downloads.DISPLAY_NAME, name)
      put(MediaStore.Downloads.MIME_TYPE, type)
      put(MediaStore.Downloads.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/$FOLDER")
      put(MediaStore.Downloads.IS_PENDING, 1)
    }
    val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
      ?: throw IOException("Android gave no place in Downloads")
    try {
      val target = resolver.openOutputStream(uri) ?: throw IOException("The new file could not be opened")
      target.use { source.inputStream().use { from -> from.copyTo(it, BUFFER) } }
      resolver.update(uri, ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }, null, null)
    } catch (error: Exception) {
      resolver.delete(uri, null, null)
      throw error
    }
    return mapOf("uri" to uri.toString(), "name" to (nameOf(uri) ?: name))
  }

  private fun nameOf(uri: android.net.Uri): String? =
    resolver.query(uri, arrayOf(MediaStore.Downloads.DISPLAY_NAME), null, null, null)?.use {
      if (it.moveToFirst()) it.getString(0) else null
    }

  private companion object {
    const val FOLDER = "Grabmux"
    const val BUFFER = 1024 * 1024
  }
}
