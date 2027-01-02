package app.grabmux.engine

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.net.wifi.WifiManager
import android.net.wifi.p2p.WifiP2pConfig
import android.net.wifi.p2p.WifiP2pGroup
import android.net.wifi.p2p.WifiP2pInfo
import android.net.wifi.p2p.WifiP2pManager
import android.os.Build
import android.os.Looper
import android.os.SystemClock
import expo.modules.kotlin.exception.CodedException
import java.net.InetAddress
import java.net.NetworkInterface
import java.security.SecureRandom
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit
import java.util.concurrent.TimeoutException
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.locks.ReentrantLock
import kotlin.concurrent.thread
import kotlin.concurrent.withLock

/** Why there is no network. The user reads a sentence for each of them, see mobile/src/backend/send/direct-link.ts. */
internal class NoLink(reason: String) : CodedException("DIRECT_$reason", "No direct link: $reason", null)

/**
 * The network of its own that a phone makes for one other phone with Wi-Fi Direct, or the one that it joins by its name and
 * password. It never searches for phones. Everything here waits, so it never runs on the main thread, on which Android
 * answers. The password is never stored or logged.
 */
// "checkPossible" asks for the permission.
@SuppressLint("MissingPermission")
internal class DirectLink(
  private val context: Context,
  /** Whether the user sees the app. */
  private val isInView: () -> Boolean,
  /** Hears the number of a network of this phone that has ended without Grabmux. */
  private val lost: (Int) -> Unit,
) {
  private val wifi = context.getSystemService(WifiManager::class.java)
  private val manager: WifiP2pManager? = context.getSystemService(WifiP2pManager::class.java)
  /** Only the name of a network that may still be there. After a crash, the next start removes it. */
  private val memory = context.getSharedPreferences("direct", Context.MODE_PRIVATE)

  private val lock = ReentrantLock()
  @Volatile private var channel: WifiP2pManager.Channel? = null
  /** The networks up to this number are over, also those that are still being made. */
  private val over = AtomicInteger()
  private val started = AtomicInteger()
  /** The number of the last one that anybody wanted. */
  val newest: Int get() = started.get()
  /** The number of the network that is there. Only used while the lock is held, like the next one. */
  private var present = 0
  /** Android makes or joins it, and has not shown it yet. */
  private var isUnderWay = false
  /** Where the other phone is, while this one is in its network. */
  @Volatile private var owner: String? = null

  /**
   * With patience, it begins again for as long, for example until Wi-Fi is on again or the user is back. The timers of
   * JavaScript could stand still then.
   */
  fun open(number: Int, name: String, password: String, isFast: Boolean, patienceMs: Int): Map<String, Any> {
    val band = if (isFast) WifiP2pConfig.GROUP_OWNER_BAND_5GHZ else WifiP2pConfig.GROUP_OWNER_BAND_2GHZ
    val config = WifiP2pConfig.Builder().setNetworkName(name).setPassphrase(password).setGroupOperatingBand(band).build()
    val end = now() + patienceMs
    while (true) {
      try {
        return begin(number, name, OPEN_MS, isOwn = true) { manager!!.createGroup(channel(), config, it) }
          .also { thread(name = "grabmux-direct") { watch(number) } }
      } catch (error: NoLink) {
        // The next round notices it if nobody wants the network any more.
        if (number <= over.get() || now() >= end) throw error
      }
      Thread.sleep(REST_MS)
    }
  }

  /** It answers at once if this phone is in this network already. */
  fun join(number: Int, name: String, password: String): Map<String, Any> {
    val config = WifiP2pConfig.Builder().setNetworkName(name).setPassphrase(password).build()
    return begin(number, name, JOIN_MS, isOwn = false) { manager!!.connect(channel(), config, it) }
  }

  /** Ends the network with this number and every older one. One that is still being made notices it by itself. */
  fun close(number: Int) {
    over.accumulateAndGet(number, ::maxOf)
    lock.withLock { if (present <= number) leave() }
  }

  /**
   * What a crash has left behind, or an end behind another app: older versions of Android say nothing about a network then.
   * So it is tried again whenever the user is back.
   */
  fun clean() {
    if (isInUse.get() || !memory.contains(NAME)) return
    lock.withLock { if (!isInUse.get()) leave() }
  }

  private fun leave() {
    remove()
    isInUse.set(false)
    try {
      // With it, Android removes everything of this app, if no other one uses Wi-Fi Direct.
      channel?.close()
    } catch (_: RuntimeException) {
      // Android has ended that side of it by itself.
    }
    channel = null
  }

  /** The network is none that Android would list, so whoever calls this address must not name one. */
  fun leadsTo(host: String): Boolean = host == owner

  private fun begin(
    number: Int, name: String, patience: Long, isOwn: Boolean, start: (WifiP2pManager.ActionListener) -> Unit,
  ): Map<String, Any> {
    started.accumulateAndGet(number, ::maxOf)
    return lock.withLock {
      checkWanted(number)
      if (!isOwn) stillIn(name)?.let { host ->
        present = number
        return about(host)
      }
      checkPossible()
      remove()
      // It may belong to screen casting or a printer. Another one beside it is not possible.
      if (group() != null || info()?.groupFormed == true) throw NoLink("BUSY")
      // Known before it is there, so that it can be removed after a crash at any moment.
      isInUse.set(true)
      memory.edit().putString(NAME, name).commit()
      present = number
      isUnderWay = false
      try {
        val host = waitFor(number, name, patience, isOwn, start)
        if (!isOwn) owner = host
        about(host)
      } catch (error: Exception) {
        remove()
        throw error
      }
    }
  }

  private fun about(host: String): Map<String, Any> =
    mapOf("host" to host, "frequency" to (group()?.frequency ?: 0), "otherFrequency" to otherFrequency())

  /** Where the other phone is, if this one has joined its network before and is still in it. */
  private fun stillIn(name: String): String? {
    if (owner == null || memory.getString(NAME, null) != name) return null
    val group = group()
    // No answer does not mean that it is gone, if Android would not tell.
    if (if (group == null) mayAsk() else group.networkName != name) return null
    return hostIn(info(), isOwn = false)?.also { owner = it }
  }

  /** Before Android 13, this needs the location, and the app has that only while the user sees it. */
  private fun mayAsk() = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU || isInView()

  /**
   * Looks whether the network of this phone is still there, and tells it once if Android has ended it, for example because
   * Wi-Fi was switched off. Whether there is one, Android also says behind another app.
   */
  private fun watch(number: Int) {
    var misses = 0
    while (misses < 2) {
      Thread.sleep(WATCH_MS)
      lock.withLock {
        if (present != number || number <= over.get()) return
        when (hasEnded()) {
          true -> misses++
          false -> misses = 0
          // No answer says nothing.
          null -> Unit
        }
      }
    }
    // JavaScript can be gone by now, and an error here would end the app.
    runCatching { lost(number) }
  }

  private fun hasEnded(): Boolean? = try {
    when (info()?.groupFormed) {
      // Another app can have made one in its place.
      true -> group().let { it != null && it.networkName != memory.getString(NAME, null) }
      false -> true
      null -> null
    }
  } catch (_: Exception) {
    null
  }

  /**
   * The address of the phone whose network it is. The first yes of Android only means that it has begun, and it can give up
   * without a word. So this looks until the network is there, and begins again if Android has nothing any more.
   */
  private fun waitFor(
    number: Int, name: String, patience: Long, isOwn: Boolean, start: (WifiP2pManager.ActionListener) -> Unit,
  ): String {
    val end = now() + patience
    var begunAt = 0L
    var isThere = false
    while (now() < end) {
      checkWanted(number)
      val group = group()
      if (group != null) {
        isUnderWay = false
        isThere = true
        if (group.networkName != name || group.isGroupOwner != isOwn) throw NoLink("BUSY")
        hostIn(info(), isOwn)?.let { return it }
      } else if (now() - begunAt >= AGAIN_MS) {
        // While it still tries, Android calls itself busy and goes on.
        when (told(start)) {
          DONE -> { begunAt = now(); isUnderWay = true }
          WifiP2pManager.P2P_UNSUPPORTED -> throw NoLink("MISSING")
          WifiP2pManager.ERROR -> throw NoLink("FAILED")
          else -> if (isUnderWay) begunAt = now()
        }
      }
      Thread.sleep(LOOK_MS)
    }
    throw NoLink(if (!isUnderWay && !isThere) "BUSY" else if (isOwn || isThere) "FAILED" else "FAR")
  }

  private fun hostIn(info: WifiP2pInfo?, isOwn: Boolean): String? {
    val address = info?.takeIf { it.groupFormed && it.isGroupOwner == isOwn }?.groupOwnerAddress ?: return null
    // Newer versions of Android name the address before the phone has it, and nobody can listen there until then.
    if (isOwn && !isOfThisPhone(address)) return null
    return address.hostAddress
  }

  private fun isOfThisPhone(address: InetAddress): Boolean =
    runCatching { NetworkInterface.getByInetAddress(address) }.getOrNull() != null

  private fun checkWanted(number: Int) {
    if (number <= over.get()) throw NoLink("STOPPED")
  }

  private fun checkPossible() {
    val isThere = manager != null && context.packageManager.hasSystemFeature(PackageManager.FEATURE_WIFI_DIRECT)
    if (!isThere) throw NoLink("MISSING")
    if (!wifi.isWifiEnabled) throw NoLink("OFF")
    val permission =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) Manifest.permission.NEARBY_WIFI_DEVICES
      else Manifest.permission.ACCESS_FINE_LOCATION
    if (context.checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED) throw NoLink("REFUSED")
    if (!mayAsk()) throw NoLink("AWAY")
  }

  /** Removes only the network that Grabmux has made or joined, and waits until it is gone. */
  private fun remove() {
    owner = null
    val name = memory.getString(NAME, null) ?: return
    try {
      remove(name)
    } catch (_: Exception) {
      // Android does not talk to this app any more. The name stays for the next time.
    }
  }

  private fun remove(name: String) {
    if (manager == null) return
    val end = now() + REMOVE_MS
    var looks = 0
    while (looks < 2 && now() < end) {
      val group = group()
      if (group?.networkName == name) {
        isUnderWay = false
        looks = 0
        told { manager.removeGroup(channel(), it) }
      } else if (group == null && info()?.groupFormed == true) {
        // Android does not say whose it is, as it does without the permission. The name stays for the next time.
        return
      } else {
        looks++
        // It can still appear after that, so it looks once more.
        if (isUnderWay) told { manager.cancelConnect(channel(), it) }
        isUnderWay = false
      }
      if (looks < 2) Thread.sleep(LOOK_MS)
    }
    if (looks == 2) memory.edit().remove(NAME).commit()
  }

  /** The channel of the Wi-Fi that this phone is in as well. */
  @Suppress("DEPRECATION")
  private fun otherFrequency(): Int = wifi.connectionInfo?.frequency?.coerceAtLeast(0) ?: 0

  private fun group(): WifiP2pGroup? = answer { done -> manager?.requestGroupInfo(channel()) { done(it) } }

  private fun info(): WifiP2pInfo? = answer { done -> manager?.requestConnectionInfo(channel()) { done(it) } }

  /** What Android says to a wish, or null if it says nothing. */
  private fun told(wish: (WifiP2pManager.ActionListener) -> Unit): Int? = answer { done ->
    wish(object : WifiP2pManager.ActionListener {
      override fun onSuccess() = done(DONE)
      override fun onFailure(reason: Int) = done(reason)
    })
  }

  private fun <T> answer(ask: ((T?) -> Unit) -> Unit): T? {
    val answer = CompletableFuture<T?>()
    try {
      ask { answer.complete(it) }
      return answer.get(ANSWER_MS, TimeUnit.MILLISECONDS)
    } catch (_: TimeoutException) {
      return null
    } catch (_: SecurityException) {
      throw NoLink("REFUSED")
    }
  }

  private fun channel(): WifiP2pManager.Channel = channel ?: connected()

  private fun connected(): WifiP2pManager.Channel {
    var own: WifiP2pManager.Channel? = null
    // Android tells it late, and by then there can be another one.
    own = manager?.initialize(context, Looper.getMainLooper()) { if (channel === own) channel = null }
    channel = own
    return own ?: throw NoLink("FAILED")
  }

  private fun now() = SystemClock.elapsedRealtime()

  companion object {
    private const val NAME = "name"
    private const val DONE = -1
    private const val LOOK_MS = 300L
    private const val ANSWER_MS = 3000L
    /** For so long Android is left alone before it is asked to begin again. */
    private const val AGAIN_MS = 4000L
    private const val OPEN_MS = 8000L
    /** Android itself would try for two minutes. */
    private const val JOIN_MS = 20_000L
    private const val REMOVE_MS = 5000L
    private const val WATCH_MS = 2000L
    private const val REST_MS = 1000L
    private const val LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"

    /** The name in the memory is that of a network that somebody wants now. */
    private val isInUse = AtomicBoolean()

    /** The form that targetIn in shared/src/facts/send/send-address.ts reads. Android demands how the name begins. */
    fun newNetwork(): Map<String, String> =
      mapOf("name" to "DIRECT-${letters(2)}-${letters(8)}", "password" to letters(16))

    private fun letters(count: Int): String {
      val random = SecureRandom()
      return String(CharArray(count) { LETTERS[random.nextInt(LETTERS.length)] })
    }
  }
}
