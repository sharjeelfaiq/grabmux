package app.grabmux.engine

import android.os.SystemClock
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.Closeable
import java.io.IOException
import java.net.InetAddress
import java.security.cert.X509Certificate
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import javax.net.ssl.SSLServerSocket
import javax.net.ssl.SSLSocket
import javax.net.ssl.X509TrustManager
import kotlin.concurrent.thread

/** What everybody at the door may do. The numbers are LIMITS in shared/src/backend/send/door-answers.ts. */
class DoorLimits : Record {
  @Field var connections: Int = 0
  @Field var ofOne: Int = 0
  @Field var quietMs: Int = 0
  @Field var handshakeMs: Int = 0
  @Field var headers: Int = 0
}

/**
 * Waits for other devices while the user has sending open, and is the only thing in Grabmux that ever listens. It checks who
 * may come in and how long they may stay. What they are told is decided in shared/src/backend/send/.
 */
internal class Door(
  private val limits: DoorLimits,
  private val files: MovingFiles,
  /** Whether the user sees the app. A window of Android with a question above it changes nothing. */
  private val isInView: () -> Boolean,
  /** Hears that "hasShut" is true now. The user may just have come back. */
  private val shut: () -> Unit,
  private val tell: (DoorCall) -> Unit,
) {
  /** Somebody is connected, so it stays open behind other apps and with a dark screen. */
  @Volatile var isKept = false

  /** It has closed by itself, because the user went away or JavaScript stands still. */
  @Volatile var hasShut = false
    private set

  private val servers = ArrayList<SSLServerSocket>()
  /** Whoever is here now. Only used while it is held. */
  private val lines = HashSet<DoorLine>()
  private val clock = Executors.newSingleThreadScheduledExecutor()
  @Volatile private var isClosed = false
  @Volatile private var seenAt = SystemClock.elapsedRealtime()
  @Volatile private var answeredAt = SystemClock.elapsedRealtime()

  /** Listens at each of these addresses, and answers with the port. It is the wanted one if that is free. */
  fun open(hosts: List<String>, port: Int): Int {
    val addresses = hosts.map { InetAddress.getByName(it) }
    // Never at all addresses of the phone, because one of them can belong to mobile data.
    val isMeant = addresses.isNotEmpty() && addresses.all { isAtHome(it) || it.isLoopbackAddress }
    if (!isMeant) throw IOException("Grabmux listens only in a home network")
    val found = listOf(port, ANY_PORT, ANY_PORT).firstNotNullOfOrNull { listenAt(addresses, it) }
      ?: throw IOException("Android gave no place to listen")
    for (server in servers) thread(name = "grabmux-door") { letIn(server) }
    clock.scheduleWithFixedDelay(::look, LOOK_MS, LOOK_MS, TimeUnit.MILLISECONDS)
    return found
  }

  /** Null if somebody else has this port at one of the addresses. */
  private fun listenAt(addresses: List<InetAddress>, wanted: Int): Int? {
    val factory = SendKey.tls(Everybody).serverSocketFactory
    var port = wanted
    try {
      for (address in addresses) {
        val server = factory.createServerSocket(port, WAITING, address) as SSLServerSocket
        servers += server
        server.needClientAuth = true
        // Leave the list of ciphers as it is. Android 10 looks at the names for TLS 1.2 in it to find out which kind of
        // key is wanted. With only those of TLS 1.3 it would show no certificate at all.
        server.enabledProtocols = arrayOf("TLSv1.3")
        port = server.localPort
      }
      return port
    } catch (_: IOException) {
      servers.forEach(::closeQuietly)
      servers.clear()
      return null
    }
  }

  /** The request with this number, if it still waits for its answer. JavaScript shows with it that it is there. */
  fun call(id: Int): DoorCall {
    answeredAt = SystemClock.elapsedRealtime()
    return here().firstNotNullOfOrNull { line -> line.call?.takeIf { it.id == id } } ?: throw LineException(null)
  }

  /** From then on nothing listens any more, and everything that moves has ended. */
  fun close() {
    synchronized(lines) { isClosed = true }
    servers.forEach(::closeQuietly)
    here().forEach(DoorLine::cut)
    clock.shutdown()
  }

  private fun closeQuietly(what: Closeable) {
    try {
      what.close()
    } catch (_: IOException) {
      // It is over in any case.
    }
  }

  private fun here(): List<DoorLine> = synchronized(lines) { lines.toList() }

  private fun letIn(server: SSLServerSocket) {
    while (!isClosed) {
      val socket = try {
        server.accept() as SSLSocket
      } catch (_: IOException) {
        // The phone can have no room for one more for a moment.
        if (!isClosed) Thread.sleep(REST_MS)
        continue
      }
      val isWelcome = try {
        welcome(socket, server.inetAddress)
      } catch (_: RuntimeException) {
        // There was no room for a second hold of it, see DoorLine.
        false
      }
      if (!isWelcome) closeQuietly(socket)
    }
  }

  private fun welcome(socket: SSLSocket, at: InetAddress): Boolean {
    val from = socket.inetAddress ?: return false
    // Only the tests on the emulator let it listen for the phone itself.
    if (!isAtHome(from) && !(from.isLoopbackAddress && at.isLoopbackAddress)) return false
    val line = synchronized(lines) {
      if (isClosed || lines.size >= limits.connections || lines.count { it.from == from } >= limits.ofOne) return false
      DoorLine(socket, from, limits, files, tell).also { lines += it }
    }
    thread(name = "grabmux-line") {
      try {
        line.serve()
      } finally {
        synchronized(lines) { lines -= line }
      }
    }
    return true
  }

  /** The timers of JavaScript stand still behind other apps, so everything that has to end is seen to here. */
  private fun look() {
    val open = here()
    open.forEach(DoorLine::endIfLate)
    val now = SystemClock.elapsedRealtime()
    if (isKept || isInView()) seenAt = now
    if (open.any { it.call?.isMoving == true }) answeredAt = now
    if (now - seenAt < AWAY_MS && now - answeredAt < SILENT_MS) return
    close()
    hasShut = true
    shut()
  }

  /** Every device has a certificate that it made itself. The shared code decides by the fingerprint who may do what. */
  private object Everybody : X509TrustManager {
    override fun checkClientTrusted(chain: Array<X509Certificate>?, authType: String?) = Unit
    override fun checkServerTrusted(chain: Array<X509Certificate>?, authType: String?) =
      throw IllegalStateException("Only for the side that listens")
    override fun getAcceptedIssuers(): Array<X509Certificate> = emptyArray()
  }

  private companion object {
    const val ANY_PORT = 0
    /** Connections that Android keeps until they are let in. */
    const val WAITING = 50
    const val REST_MS = 100L
    const val LOOK_MS = 500L
    /** Long enough to go from one page of the app to the next. */
    const val AWAY_MS = 2000L
    /**
     * The shared code closes ten minutes after somebody has gone, which it notices after a minute and a half. This is for when
     * it does not run any more.
     */
    const val SILENT_MS = 12 * 60_000L
  }
}
