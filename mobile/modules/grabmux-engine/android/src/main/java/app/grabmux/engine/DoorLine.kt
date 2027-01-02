package app.grabmux.engine

import android.os.ParcelFileDescriptor
import android.os.SystemClock
import android.system.ErrnoException
import android.system.Os
import android.system.OsConstants
import java.io.BufferedInputStream
import java.io.InputStream
import java.net.InetAddress
import java.security.cert.X509Certificate
import java.util.concurrent.atomic.AtomicInteger
import javax.net.ssl.SSLSocket

/**
 * One connection to the door, with one request after the other. Every wait has an end, and it counts for the whole piece:
 * somebody who sends a letter now and then would never be quiet for long.
 */
internal class DoorLine(
  private val socket: SSLSocket,
  val from: InetAddress,
  private val limits: DoorLimits,
  private val files: MovingFiles,
  /** Hands a request to JavaScript, which has to answer it. */
  private val tell: (DoorCall) -> Unit,
) {
  /** The same for all requests that come over it. */
  val number = numbers.incrementAndGet()

  /**
   * A second hold of the same connection. To close the encrypted one would first send a goodbye, and that can wait for ever
   * for a device that takes nothing any more.
   */
  private val hold = checkNotNull(ParcelFileDescriptor.fromSocket(socket))
  private var isOver = false
  @Volatile private var isCut = false

  /** When it is ended, by the clock of the phone since its start. */
  @Volatile private var until = 0L

  /** The request that waits for its answer. */
  @Volatile var call: DoorCall? = null
    private set

  init {
    within(limits.handshakeMs)
  }

  /** What happens now has so much time. Null while the other device waits for this one. */
  fun within(ms: Int?) {
    until = if (ms == null) Long.MAX_VALUE else SystemClock.elapsedRealtime() + ms
  }

  fun endIfLate() {
    if (SystemClock.elapsedRealtime() > until) cut()
  }

  /** A file that moves has no end, but it may not stand still. */
  fun hasMoved() = within(limits.quietMs)

  /** Everything until the end of the connection. Whatever a stranger does here must not end the app. */
  fun serve() {
    try {
      socket.startHandshake()
      val device = SendKey.fingerprint(socket.session.peerCertificates[0] as X509Certificate)
      val input = BufferedInputStream(socket.inputStream)
      // Whoever has just come says at once what it wants. Later it may think about it.
      var quietMs = limits.handshakeMs
      do {
        within(quietMs)
        quietMs = limits.quietMs
        val goesOn = answerNext(device, input)
      } while (goesOn)
    } catch (_: Exception) {
      // It is gone, was sent away, or never spoke like Grabmux.
    } finally {
      end()
    }
  }

  private fun answerNext(device: String, input: InputStream): Boolean {
    val output = socket.outputStream
    val head = try {
      DoorHead.read(input, limits.headers) { within(limits.handshakeMs) } ?: return false
    } catch (_: BadHead) {
      within(LAST_MS)
      output.write(DoorCall.firstLines(BAD_REQUEST, 0, false))
      return letGo(input)
    }
    val next = DoorCall(numbers.incrementAndGet(), device, head, this, input, output, files)
    within(null)
    call = next
    // Whoever cuts it from now on also ends this request.
    if (isCut) return false
    tell(next)
    val goesOn = next.waitForEnd()
    call = null
    return goesOn || letGo(input)
  }

  /** Takes what is still on its way for a moment. Otherwise the other device could miss why it was refused. */
  private fun letGo(input: InputStream): Boolean {
    within(LAST_MS)
    val buffer = ByteArray(8 * 1024)
    while (input.read(buffer) >= 0) Unit
    return false
  }

  /** Ends it from any thread, also while another one waits for the other device. */
  @Synchronized
  fun cut() {
    if (isOver) return
    isCut = true
    try {
      Os.shutdown(hold.fileDescriptor, OsConstants.SHUT_RDWR)
    } catch (_: ErrnoException) {
      // The other device was faster.
    }
    call?.end()
  }

  private fun end() {
    cut()
    synchronized(this) {
      isOver = true
      hold.close()
    }
    try {
      socket.close()
    } catch (_: Exception) {
      // Nobody needs it any more.
    }
  }

  private companion object {
    /** For connections and for requests, also those of an earlier door, so that no late answer reaches a wrong one. */
    val numbers = AtomicInteger()
    const val BAD_REQUEST = 400
    const val LAST_MS = 1000
  }
}
