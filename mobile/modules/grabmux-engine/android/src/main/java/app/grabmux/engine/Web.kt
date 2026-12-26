package app.grabmux.engine

import java.io.File
import java.io.IOException
import java.security.MessageDigest

/** Downloads a file whose address and size are known, such as a new version of yt-dlp. */
internal object Web {
  /** Answers with the SHA-256 of what arrived. */
  fun download(address: String, target: File, maxBytes: Long, onBytes: (Long) -> Unit): String {
    Internet.open(address).use { answer ->
      if (answer.code != OK) throw IOException("The update could not be downloaded (${answer.code})")
      val content = answer.body ?: throw IOException("The update is empty")
      val sum = MessageDigest.getInstance("SHA-256")
      val buffer = ByteArray(BUFFER)
      var bytes = 0L
      content.byteStream().use { source ->
        target.outputStream().use { file ->
          while (true) {
            val read = source.read(buffer)
            if (read < 0) break
            bytes += read
            // Never fill the phone with more than the release says it holds.
            if (bytes > maxBytes) throw IOException("The update is larger than expected")
            file.write(buffer, 0, read)
            sum.update(buffer, 0, read)
            onBytes(bytes)
          }
          file.fd.sync()
        }
      }
      return sum.digest().joinToString("") { "%02x".format(it) }
    }
  }

  private const val OK = 200
  private const val BUFFER = 64 * 1024
}
