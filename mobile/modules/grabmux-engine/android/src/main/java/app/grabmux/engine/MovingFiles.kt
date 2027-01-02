package app.grabmux.engine

import android.content.Context
import android.net.Uri
import expo.modules.kotlin.exception.CodedException
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.IOException
import java.io.InputStream

/** This phone has no room for the file, or it cannot be written. */
internal class NotWrittenException(cause: IOException) :
  CodedException("NOT_WRITTEN", cause.message ?: "The file could not be written", cause)

/**
 * The files that move between two devices, whether this phone calls or listens. One in the app's own folders has a path, and
 * a saved one has an address of Android.
 */
internal class MovingFiles(private val context: Context) {
  private val sums = Sums()

  /** The SHA-256 of a file. It is known already if the whole file has just moved. */
  fun sum(file: String): String = sums.take(file, sizeOf(file)) ?: open(file).use { Files.sha256(it) }

  fun forgetSums() = sums.forget()

  /** How large it is, or -1 if it is not there. */
  fun sizeOf(file: String): Long = try {
    if (isPath(file)) File(file).takeIf { it.isFile }?.length() ?: -1
    else context.contentResolver.openFileDescriptor(Uri.parse(file), "r")?.use { it.statSize } ?: -1
  } catch (_: IOException) {
    -1
  } catch (_: SecurityException) {
    // It belongs to another app now.
    -1
  }

  /** Hands on the rest of a file, piece by piece. */
  fun read(file: String, from: Long, total: Long, moved: (Long) -> Unit, write: (ByteArray, Int) -> Unit): Unit =
    open(file).use { source ->
      skip(source, from)
      copy(file, source, from, total, moved, write)
    }

  /** Adds what comes to a file in the app's own folders. */
  fun append(source: InputStream, file: String, from: Long, total: Long, moved: (Long) -> Unit): Unit =
    FileOutputStream(file, true).use { target ->
      copy(file, source, from, total, moved) { buffer, size ->
        try {
          target.write(buffer, 0, size)
        } catch (error: IOException) {
          throw NotWrittenException(error)
        }
      }
    }

  private fun isPath(file: String) = file.startsWith("/")

  private fun open(file: String): InputStream {
    if (isPath(file)) return FileInputStream(File(file))
    return context.contentResolver.openInputStream(Uri.parse(file)) ?: throw IOException("The file is not there")
  }

  private fun skip(source: InputStream, bytes: Long) {
    var left = bytes
    while (left > 0) {
      val skipped = source.skip(left)
      if (skipped <= 0) throw IOException("The file is shorter than before")
      left -= skipped
    }
  }

  /** Never more than was announced. */
  private fun copy(
    file: String,
    source: InputStream,
    from: Long,
    total: Long,
    moved: (Long) -> Unit,
    write: (ByteArray, Int) -> Unit,
  ) = sums.follow(file, from) { add ->
    val buffer = ByteArray(BUFFER)
    var bytes = from
    while (true) {
      val size = source.read(buffer)
      if (size < 0) break
      if (bytes + size > total) throw IOException("The file is longer than announced")
      write(buffer, size)
      add(buffer, size)
      bytes += size
      moved(bytes)
    }
    if (bytes < total) throw IOException("The file has ended too early")
  }

  private companion object {
    const val BUFFER = 64 * 1024
  }
}
