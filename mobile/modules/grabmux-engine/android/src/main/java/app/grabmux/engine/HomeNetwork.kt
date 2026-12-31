package app.grabmux.engine

import android.content.Context
import android.net.ConnectivityManager
import android.net.LinkAddress
import android.net.LinkProperties
import android.net.Network
import android.net.NetworkCapabilities
import java.io.IOException
import java.math.BigInteger
import java.net.Inet4Address
import java.net.InetAddress
import java.net.Socket

/** An address that only a home network has. The same as isAtHome in shared/src/facts/send/send-address.ts. */
internal fun isAtHome(address: InetAddress): Boolean =
  address is Inet4Address && (address.isSiteLocalAddress || address.isLinkLocalAddress)

/** The Wi-Fi that this phone is in, or its cable. Never mobile data, and never a VPN, which can run through a Wi-Fi. */
internal class HomeNetwork(context: Context) {
  private val manager = context.getSystemService(ConnectivityManager::class.java)

  /** Where devices in the same network find this phone. */
  fun addresses(): List<String> = links()
    .flatMap { (_, link) -> link.linkAddresses.map { it.address } }
    .filter(::isAtHome)
    .mapNotNull { it.hostAddress }
    .distinct()

  /**
   * The network in which this address is, or null to leave the way to Android. A router without internet is why this is
   * needed: with mobile data on, Android sends everything there that names no network, and nobody in the Wi-Fi is reached.
   */
  fun leadingTo(host: String): Network? {
    val address = InetAddress.getByName(host)
    return links().firstOrNull { (_, link) -> link.linkAddresses.any { isBeside(it, address) } }?.first?.takeIf(::isAllowed)
  }

  // The newer way of Android only tells about changes, and here nobody waits for one.
  @Suppress("DEPRECATION")
  private fun links(): List<Pair<Network, LinkProperties>> = manager.allNetworks.mapNotNull { network ->
    val about = manager.getNetworkCapabilities(network) ?: return@mapNotNull null
    val isHome = HOME.any { about.hasTransport(it) } && !about.hasTransport(NetworkCapabilities.TRANSPORT_VPN)
    if (isHome) manager.getLinkProperties(network)?.let { network to it } else null
  }

  private fun isBeside(own: LinkAddress, other: InetAddress): Boolean {
    val (mine, theirs) = own.address.address to other.address
    if (mine.size != theirs.size) return false
    val rest = mine.size * 8 - own.prefixLength
    return BigInteger(1, mine).shiftRight(rest) == BigInteger(1, theirs).shiftRight(rest)
  }

  /** Some VPNs let nothing go past them. Then Android decides, which can still work. */
  private fun isAllowed(network: Network): Boolean = try {
    Socket().use { network.bindSocket(it) }
    true
  } catch (_: IOException) {
    false
  }

  private companion object {
    val HOME = listOf(NetworkCapabilities.TRANSPORT_WIFI, NetworkCapabilities.TRANSPORT_ETHERNET)
  }
}
