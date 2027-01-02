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
  private val shut: (Door) -> Unit,
  /** Hears now and then that it is only kept open. The timers of JavaScript stand still then, and somebody may be gone. */
  private val remind: () -> Unit,
  private val tell: (DoorCall) -> Unit,
) {
  /** Somebody is connected, so it stays open behind other apps and with a dark screen. */
  @Volatile var isKept = false

  /** It has closed by itself, because the user went away or JavaScript stands still. */
  @Volatile var hasShut = false
    private set

  /** Only used while it is held, because a new place can come while the door closes. */
  private val servers = ArrayList<SSLServerSocket>()
  /** Whoever is here now. Only used while it is held. */
  private val lines = HashSet<DoorLine>()
  private val clock = Executors.newSingleThreadScheduledExecutor()
  @Volatile private var isClosed = false
  @Volatile private var seenAt = SystemClock.elapsedRealtime()
  @Volatile private var answeredAt = SystemClock.elapsedRealtime()
  private var remindedAt = 0L

  /** Listens at each of these addresses, and answers with the port. It is the wanted one if that is free. */
  fun open(hosts: List<String>, port: Int): Int {
    val addresses = hosts.map(::meant)
    if (addresses.isEmpty()) throw IOException("There is no place to listen")
    val found = listOf(port, ANY_PORT, ANY_PORT).firstNotNullOfOrNull { listenAt(addresses, it) } ?: throw noPlace()
    clock.scheduleWithFixedDelay(::look, LOOK_MS, LOOK_MS, TimeUnit.MILLISECONDS)
    return found
  }

  /**
   * The network of this phone is there again, and can have another address than before. The port stays, because the other phone
   * knows it from the code.
   */
  fun move(from: String, to: String) {
    val (old, new) = meant(from) to meant(to)
    val port = synchronized(servers) {
      val before = servers.filter { it.inetAddress == old }
      before.forEach(::closeQuietly)
      servers -= before.toSet()
      before.firstOrNull()?.localPort
    }
    if (port == null || listenAt(listOf(new), port) == null) throw noPlace()
  }

  /** Never at all addresses of the phone, because one of them can belong to mobile data. */
  private fun meant(host: String): InetAddress {
    val address = InetAddress.getByName(host)
    if (isAtHome(address) || address.isLoopbackAddress) return address
    throw IOException("Grabmux listens only in a home network")
  }

  private fun noPlace() = IOException("Android gave no place to listen")

  /** Null if somebody else has this port at one of the addresses. */
  private fun listenAt(addresses: List<InetAddress>, wanted: Int): Int? {
    val factory = SendKey.tls(Everybody).serverSocketFactory
    val opened = ArrayList<SSLServerSocket>()
    var port = wanted
    try {
      for (address in addresses) {
        val server = factory.createServerSocket(port, WAITING, address) as SSLServerSocket
        opened += server
        server.needClientAuth = true
        // Leave the list of ciphers as it is. Android 10 looks at the names for TLS 1.2 in it to find out which kind of
        // key is wanted. With only those of TLS 1.3 it would show no certificate at all.
        server.enabledProtocols = arrayOf("TLSv1.3")
        port = server.localPort
      }
    } catch (_: IOException) {
      opened.forEach(::closeQuietly)
      return null
    }
    val isLate = synchronized(servers) { isClosed || !servers.addAll(opened) }
    if (isLate) {
      opened.forEach(::closeQuietly)
      return null
    }
    for (server in opened) thread(name = "grabmux-door") { letIn(server) }
    return port
  }

  /** The request with this number, if it still waits for its answer. JavaScript shows with it that it is there. */
  fun call(id: Int): DoorCall {
    answeredAt = SystemClock.elapsedRealtime()
    return here().firstNotNullOfOrNull { line -> line.call?.takeIf { it.id == id } } ?: throw LineException(null)
  }

  /** From then on nothing listens any more, and everything that moves has ended. */
  fun close() {
    synchronized(lines) { isClosed = true }
    synchronized(servers) { servers.forEach(::closeQuietly) }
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
    while (!server.isClosed) {
      val socket = try {
        server.accept() as SSLSocket
      } catch (_: IOException) {
        // The phone can have no room for one more for a moment.
        if (!server.isClosed) Thread.sleep(REST_MS)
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
    val isSeen = isInView()
    if (isKept || isSeen) seenAt = now
    if (isKept && !isSeen && now - remindedAt >= REMIND_MS) {
      remindedAt = now
      // An error would end this clock, and with it everything that closes the door and sends strangers away.
      runCatching(remind)
    }
    if (open.any { it.call?.isMoving == true }) answeredAt = now
    if (now - seenAt < AWAY_MS && now - answeredAt < SILENT_MS) return
    close()
    hasShut = true
    shut(this)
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
    const val REMIND_MS = 5000L
    /**
     * In front, the shared code closes ten minutes after somebody has gone, which it notices after a minute and a half. This is
     * for when it does not run any more.
     */
    const val SILENT_MS = 12 * 60_000L
  }
}
