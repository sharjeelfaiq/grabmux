package app.grabmux.engine

import android.system.ErrnoException
import android.system.Os
import android.system.OsConstants
import android.util.Base64
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.RandomAccessFile
import java.security.MessageDigest

/** Files in the app's own folders. Problems keep the names that Linux gives them, like ENOSPC. */
internal object Files {
  fun stat(path: String): Map<String, Any>? = try {
    val found = Os.stat(path)
    mapOf(
      "size" to found.st_size.toDouble(),
      "isFile" to OsConstants.S_ISREG(found.st_mode),
      "isFolder" to OsConstants.S_ISDIR(found.st_mode),
      "changedAt" to found.st_mtime * 1000.0,
    )
  } catch (error: ErrnoException) {
    if (error.errno == OsConstants.ENOENT || error.errno == OsConstants.ENOTDIR) null else throw error
  }

  fun list(path: String): List<String> {
    val names = File(path).list()
    if (names == null) {
      Os.stat(path)
      throw ErrnoException("list $path", OsConstants.EACCES)
    }
    return names.sorted()
  }

  fun readText(path: String): String = FileInputStream(path).use { it.readBytes().decodeToString() }

  fun writeText(path: String, text: String, append: Boolean) =
    FileOutputStream(path, append).use { it.write(text.encodeToByteArray()) }

  fun readBytes(path: String): String =
    Base64.encodeToString(FileInputStream(path).use { it.readBytes() }, Base64.NO_WRAP)

  fun writeBytes(path: String, base64: String) =
    FileOutputStream(path).use { it.write(Base64.decode(base64, Base64.NO_WRAP)) }

  fun makeFolder(path: String) {
    if (!File(path).mkdirs() && !File(path).isDirectory) {
      Os.mkdir(path, OsConstants.S_IRWXU)
    }
  }

  fun move(from: String, to: String) = Os.rename(from, to)

  /** Does not mind if there is nothing. */
  fun remove(path: String) {
    val file = File(path)
    if (!file.deleteRecursively()) Os.remove(path)
  }

  fun cut(path: String, bytes: Long) = RandomAccessFile(path, "rw").use { it.setLength(bytes) }

  fun freeBytes(path: String): Double = Os.statvfs(path).let { it.f_bavail.toDouble() * it.f_frsize }

  fun copy(from: String, to: String) = FileInputStream(from).use { source ->
    FileOutputStream(to).use { target ->
      source.copyTo(target, BUFFER)
      target.fd.sync()
    }
  }

  fun sha256(path: String): String {
    val sum = MessageDigest.getInstance("SHA-256")
    val buffer = ByteArray(BUFFER)
    FileInputStream(path).use { source ->
      while (true) {
        val read = source.read(buffer)
        if (read < 0) break
        sum.update(buffer, 0, read)
      }
    }
    return hex(sum.digest())
  }

  fun sha256OfText(text: String): String =
    hex(MessageDigest.getInstance("SHA-256").digest(text.toByteArray()))

  private fun hex(bytes: ByteArray) = bytes.joinToString("") { "%02x".format(it) }

  /** The length without the zeros at the end, which a sudden end can leave there. */
  fun endOfData(path: String): Double = RandomAccessFile(path, "r").use { file ->
    val buffer = ByteArray(BUFFER)
    var end = file.length()
    while (end > 0) {
      val start = maxOf(0, end - BUFFER)
      val size = (end - start).toInt()
      file.seek(start)
      file.readFully(buffer, 0, size)
      val last = (size - 1 downTo 0).firstOrNull { buffer[it] != 0.toByte() }
      if (last != null) return (start + last + 1).toDouble()
      end = start
    }
    0.0
  }

  /** How many bytes at the end of a file are also the beginning of the other one. */
  fun overlapOf(path: String, other: String): Double = RandomAccessFile(path, "r").use { file ->
    val piece = File(other).readBytes()
    val end = ByteArray(minOf(file.length(), piece.size.toLong()).toInt())
    file.seek(file.length() - end.size)
    file.readFully(end)
    // The first place is the longest overlap.
    val at = (0..end.size - LEAST_OVERLAP).firstOrNull { start ->
      (start until end.size).all { end[it] == piece[it - start] }
    }
    if (at == null) 0.0 else (end.size - at).toDouble()
  }

  private const val BUFFER = 1024 * 1024

  /** One packet of a video in pieces is this long. Less can be the same by chance. */
  private const val LEAST_OVERLAP = 188
}
