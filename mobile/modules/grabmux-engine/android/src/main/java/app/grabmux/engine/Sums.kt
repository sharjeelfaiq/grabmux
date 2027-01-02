package app.grabmux.engine

import java.security.MessageDigest

/**
 * The checksums of files that move between two devices, worked out while they move. Otherwise a phone reads a file of some
 * gigabytes a second time at its end, and the user waits. What is known here counts only for a whole file without a gap.
 */
internal class Sums {
  private class Running {
    val digest: MessageDigest = MessageDigest.getInstance("SHA-256")
    var bytes = 0L
    var isMoving = true
  }

  private val running = HashMap<String, Running>()

  /**
   * Moves a piece of the file that begins at this byte. The work hands over each part once it has moved. A piece that does not
   * begin where the last one ended leaves no checksum behind, like after a break in which the other device got less.
   */
  fun follow(file: String, from: Long, work: (add: (ByteArray, Int) -> Unit) -> Unit) {
    val sum = begin(file, from) ?: return work { _, _ -> }
    try {
      work { buffer, size ->
        sum.digest.update(buffer, 0, size)
        sum.bytes += size
      }
    } finally {
      synchronized(running) { sum.isMoving = false }
    }
  }

  private fun begin(file: String, from: Long): Running? = synchronized(running) {
    val last = running.remove(file)
    val next = when {
      from == 0L -> Running()
      // The connection from before a break can still be at work on it.
      last != null && !last.isMoving && last.bytes == from -> last.apply { isMoving = true }
      else -> null
    }
    next?.also { running[file] = it }
  }

  /** The SHA-256 if all of these bytes have moved, or null if the file has to be read. It is told only once. */
  fun take(file: String, size: Long): String? = synchronized(running) {
    val sum = running.remove(file)?.takeIf { !it.isMoving && it.bytes == size } ?: return null
    Files.hex(sum.digest.digest())
  }

  fun forget() = synchronized(running) { running.clear() }
}
