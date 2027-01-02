package app.grabmux.engine

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.CancellationSignal
import android.provider.OpenableColumns
import android.system.Os
import android.system.OsConstants
import android.system.StructPollfd
import androidx.core.content.FileProvider
import java.io.File
import java.io.FileDescriptor
import java.io.FileOutputStream
import java.io.IOException

/** The list of a backup, for the app that Grabmux hands it to. */
class BackupFiles : FileProvider()

/** Hands saved files to Google Drive, and reads the files of a backup that the user has chosen. */
internal class Backup(private val context: Context) {
  private val lists = File(context.cacheDir, "backup")

  /** Set while a file is copied. There is never more than one at a time. */
  @Volatile private var copying: CancellationSignal? = null

  init {
    forgetOldLists()
  }

  /** Whether the app is there, switched on and takes files. */
  fun hasDrive(): Boolean {
    val intent = Intent(Intent.ACTION_SEND).setType(ANY).setPackage(DRIVE)
    return intent.resolveActivity(context.packageManager) != null
  }

  /** Its windows have names of their own, which can change, so only the app is named. False if it did not open. */
  fun toDrive(files: List<Uri>, type: String): Boolean = try {
    val intent = Saving.sending(files, type).setPackage(DRIVE)
    context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    true
  } catch (_: ActivityNotFoundException) {
    false
  } catch (_: SecurityException) {
    false
  }

  /** The other app may read it only after Grabmux has handed it over. An earlier one stays, because it may still be read. */
  fun writeList(name: String, text: String): String {
    if (!lists.isDirectory && !lists.mkdirs()) throw IOException("The folder for the list could not be made")
    val file = File(lists, name)
    file.writeText(text)
    return FileProvider.getUriForFile(context, "${context.packageName}.backup", file).toString()
  }

  /** Nobody reads them any more. */
  private fun forgetOldLists() {
    val before = System.currentTimeMillis() - DAY_MS
    lists.listFiles()?.filter { it.lastModified() < before }?.forEach { it.delete() }
  }

  /** The name and the size of a file, as far as the app that has it tells them. */
  fun describe(file: Uri): Map<String, Any?> {
    val columns = arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE)
    val nothing = mapOf("name" to null, "bytes" to null)
    return try {
      context.contentResolver.query(file, columns, null, null, null)?.use { row ->
        if (!row.moveToFirst()) return nothing
        val place = { column: String -> row.getColumnIndex(column).takeIf { it >= 0 && !row.isNull(it) } }
        // Some lists say 0 for a file whose size they do not know.
        val bytes = place(OpenableColumns.SIZE)?.let(row::getLong)?.takeIf { it > 0 }?.toDouble()
        mapOf("name" to place(OpenableColumns.DISPLAY_NAME)?.let(row::getString), "bytes" to bytes)
      } ?: nothing
    } catch (_: Exception) {
      // Each app has its own errors for a file that is gone.
      nothing
    }
  }

  /** Copies a chosen file into the app's own folder. The other app may have to get it from the internet first. */
  fun take(file: Uri, to: String) {
    val signal = CancellationSignal()
    copying = signal
    try {
      val source = context.contentResolver.openAssetFileDescriptor(file, "r", signal)
        ?: throw IOException("The file could not be opened")
      source.createInputStream().use { input ->
        FileOutputStream(to).use { output ->
          val buffer = ByteArray(BUFFER)
          while (true) {
            waitForMore(source.fileDescriptor, signal)
            val size = input.read(buffer)
            if (size < 0) break
            output.write(buffer, 0, size)
          }
          output.fd.sync()
        }
      }
    } finally {
      copying = null
    }
  }

  fun stop() {
    copying?.cancel()
  }

  /** A read would wait for the internet of the other app, and nothing could end it. At the end of a file it is ready too. */
  private fun waitForMore(file: FileDescriptor, signal: CancellationSignal) {
    val question = StructPollfd().apply {
      fd = file
      events = OsConstants.POLLIN.toShort()
    }
    do signal.throwIfCanceled() while (Os.poll(arrayOf(question), LOOK_MS) == 0)
  }

  private companion object {
    const val DRIVE = "com.google.android.apps.docs"
    const val ANY = "*/*"
    const val BUFFER = 1024 * 1024
    const val LOOK_MS = 300
    const val DAY_MS = 24 * 60 * 60 * 1000L
  }
}
