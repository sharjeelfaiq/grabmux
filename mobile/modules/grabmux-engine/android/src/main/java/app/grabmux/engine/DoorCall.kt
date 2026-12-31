package app.grabmux.engine

import java.io.ByteArrayOutputStream
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.util.concurrent.CountDownLatch

/**
 * One request. JavaScript hears of it and decides everything: see answersOf in shared/src/backend/send/door-answers.ts. It does
 * one thing after the other with it, and bytes of files never go through it.
 */
internal class DoorCall(
  val id: Int,
  /** The fingerprint of the certificate that the other device has proved to own. */
  val device: String,
  private val head: DoorHead,
  val line: DoorLine,
  private val input: InputStream,
  private val output: OutputStream,
  private val files: MovingFiles,
) {
  val method get() = head.method
  val url get() = head.url
  val length get() = head.length

  /** What has not come yet of what the other device has announced. */
  private var left = head.length
  private var hasBegun = false
  private val over = CountDownLatch(1)

  /** Whether another request can come over the same connection. */
  @Volatile private var goesOn = false

  /** A file can take hours, and JavaScript has nothing to do then. */
  @Volatile var isMoving = false
    private set

  fun waitForEnd(): Boolean {
    over.await()
    return goesOn
  }

  /** The connection is over, so there is nobody to answer. */
  fun end() = over.countDown()

  /** The body as text. All of it has to be here in this time. */
  fun read(most: Int, patienceMs: Int): String {
    if (left > most) throw LineException(TOO_LARGE)
    line.within(patienceMs)
    val text = ByteArrayOutputStream()
    val body = Body()
    val buffer = ByteArray(BUFFER)
    while (true) {
      val size = body.read(buffer)
      if (size < 0) break
      text.write(buffer, 0, size)
    }
    // It ends early only if the connection has ended.
    if (left > 0) throw LineException(null)
    line.within(null)
    return text.toByteArray().decodeToString()
  }

  /** Answers with the rest of a file, which has to be as large as was said. */
  fun give(file: String, from: Long, total: Long, moved: (Long) -> Unit) {
    if (files.sizeOf(file) != total) throw LineException(NOT_THERE)
    moving(moved) { hear ->
      files.read(file, from, total, hear) { buffer, size ->
        if (!hasBegun) {
          hasBegun = true
          output.write(firstLines(OK, total - from, true))
        }
        output.write(buffer, 0, size)
      }
      output.flush()
    }
    finish(left == 0L)
  }

  /** Adds the body to a file, and never more than was said. */
  fun take(file: String, from: Long, total: Long, moved: (Long) -> Unit) {
    if (left != total - from) throw LineException(TOO_LARGE)
    moving(moved) { files.append(Body(), file, from, total, it) }
  }

  /** If an answer has begun already, this only ends the connection. */
  fun reply(status: Int, text: String) {
    if (hasBegun) return line.cut()
    val body = text.encodeToByteArray()
    // What is still on its way after an error is not wanted.
    val isGood = status == OK && left == 0L
    val answer = firstLines(status, body.size.toLong(), isGood) + body
    hasBegun = true
    // What this phone offers can have some megabytes, and a slow Wi-Fi needs a while for them.
    for (from in answer.indices step BUFFER) {
      line.hasMoved()
      output.write(answer, from, minOf(BUFFER, answer.size - from))
    }
    output.flush()
    finish(isGood)
  }

  private fun finish(isGood: Boolean) {
    goesOn = isGood
    over.countDown()
  }

  private fun moving(moved: (Long) -> Unit, work: ((Long) -> Unit) -> Unit) {
    isMoving = true
    line.hasMoved()
    try {
      work { bytes ->
        line.hasMoved()
        moved(bytes)
      }
      line.within(null)
    } finally {
      isMoving = false
    }
  }

  /** Ends where the other device said that it ends, whatever comes after that. */
  private inner class Body : InputStream() {
    override fun read(): Int = throw IOException("Only whole pieces are read")

    override fun read(buffer: ByteArray, offset: Int, size: Int): Int {
      if (left == 0L) return -1
      val got = input.read(buffer, offset, minOf(size.toLong(), left).toInt())
      if (got > 0) left -= got
      return got
    }
  }

  companion object {
    private const val OK = 200
    private const val NOT_THERE = 404
    private const val TOO_LARGE = 413
    private const val BUFFER = 8 * 1024

    /** The first lines of an answer. The other side reads only the number, and no words beside it. */
    fun firstLines(status: Int, length: Long, goesOn: Boolean): ByteArray {
      val lines = listOf(
        "HTTP/1.1 $status ${if (status == OK) "OK" else "Refused"}",
        "Content-Length: $length",
        "Connection: ${if (goesOn) "keep-alive" else "close"}",
      )
      return lines.joinToString("\r\n", postfix = "\r\n\r\n").encodeToByteArray()
    }
  }
}
