package app.grabmux.engine

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities

/**
 * Tells whether the connection that apps use now costs data. Android decides that: mobile data does,
 * and so does a Wi-Fi that comes from another phone, or that the user marked in Android's settings.
 */
internal class Connections(private val context: Context, private val tell: (String) -> Unit) {
  private var callback: ConnectivityManager.NetworkCallback? = null
  private var told: String? = null

  /** Tells the first state at once, and then each change. */
  fun watch(isWanted: Boolean) {
    val manager = context.getSystemService(ConnectivityManager::class.java)
    callback?.let(manager::unregisterNetworkCallback)
    callback = null
    told = null
    if (!isWanted) return
    // Without a connection, Android says nothing in the beginning.
    if (manager.activeNetwork == null) tellOnce("none")
    callback = object : ConnectivityManager.NetworkCallback() {
      override fun onCapabilitiesChanged(network: Network, capabilities: NetworkCapabilities) {
        val isFree = capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED) ||
          // For now, for example on some kinds of 5G.
          capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_TEMPORARILY_NOT_METERED)
        tellOnce(if (isFree) "free" else "costs-data")
      }

      override fun onLost(network: Network) = tellOnce("none")
    }.also(manager::registerDefaultNetworkCallback)
  }

  @Synchronized
  private fun tellOnce(connection: String) {
    if (connection == told) return
    told = connection
    tell(connection)
  }
}
