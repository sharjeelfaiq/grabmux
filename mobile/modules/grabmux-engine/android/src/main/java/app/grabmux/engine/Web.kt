package app.grabmux.engine

import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/** Downloads a file whose address and size are known, such as a new version of yt-dlp. */
internal object Web {
  /** Answers with the SHA-256 of what arrived. */
  fun download(address: String, target: File, maxBytes: Long, onBytes: (Long) -> Unit): String {
    val connection = URL(address).openConnection() as HttpURLConnection
    connection.connectTimeout = QUIET_MS
    connection.readTimeout = QUIET_MS
    connection.setRequestProperty("User-Agent", "Grabmux")
    try {
      val status = connection.responseCode
      if (status != HttpURLConnection.HTTP_OK) throw IOException("The update could not be downloaded ($status)")
      val sum = MessageDigest.getInstance("SHA-256")
      val buffer = ByteArray(BUFFER)
      var bytes = 0L
      connection.inputStream.use { source ->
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
    } finally {
      connection.disconnect()
    }
  }

  private const val QUIET_MS = 30_000
  private const val BUFFER = 64 * 1024
}
