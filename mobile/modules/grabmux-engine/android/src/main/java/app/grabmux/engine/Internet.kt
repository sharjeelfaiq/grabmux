package app.grabmux.engine

import android.content.Context
import com.facebook.react.modules.network.OkHttpClientProvider
import java.io.IOException
import java.net.Authenticator
import java.net.ConnectException
import java.net.Inet4Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.PasswordAuthentication
import java.net.Proxy
import java.net.ProxySelector
import java.net.Socket
import java.net.SocketAddress
import java.net.URI
import java.net.UnknownHostException
import java.util.concurrent.TimeUnit
import javax.net.SocketFactory
import javax.net.ssl.SNIHostName
import javax.net.ssl.SSLSocket
import javax.net.ssl.SSLSocketFactory
import okhttp3.CookieJar
import okhttp3.Credentials
import okhttp3.Dns
import okhttp3.OkHttpClient
import okhttp3.Request

/**
 * Which way the app itself goes to the internet, for its pictures and for updates. The programs get
 * the same proxy from the app, see shared/src/backend/proxy/.
 */
internal object Internet {
  /** The mode is "system", "none", or the kind of the user's own proxy. */
  data class Way(
    val mode: String,
    val host: String,
    val port: Int,
    val user: String,
    val password: String,
    val onlyIPv4: Boolean,
  ) {
    val isOwn get() = mode != "system" && mode != "none"
    val hasLogin get() = user.isNotEmpty() || password.isNotEmpty()
  }

  @Volatile private var way = Way("system", "", 0, "", "", false)
  private val system: ProxySelector? = ProxySelector.getDefault()
  private lateinit var client: OkHttpClient

  private object Selector : ProxySelector() {
    override fun select(uri: URI?): List<Proxy> {
      val now = way
      if (now.mode == "system") return system?.select(uri) ?: listOf(Proxy.NO_PROXY)
      if (!now.isOwn) return listOf(Proxy.NO_PROXY)
      val type = if (now.mode == "socks5") Proxy.Type.SOCKS else Proxy.Type.HTTP
      return listOf(Proxy(type, InetSocketAddress.createUnresolved(now.host, now.port)))
    }

    override fun connectFailed(uri: URI?, address: SocketAddress?, error: IOException?) = Unit
  }

  private object Names : Dns {
    override fun lookup(hostname: String): List<InetAddress> {
      val all = Dns.SYSTEM.lookup(hostname)
      if (!way.onlyIPv4) return all
      return all.filterIsInstance<Inet4Address>().ifEmpty { throw UnknownHostException(hostname) }
    }
  }

  /** For a proxy whose address begins with https://, which OkHttp does not know by itself. */
  private object Sockets : SocketFactory() {
    override fun createSocket(): Socket {
      val now = way
      if (now.mode != "https") return Socket()
      return (SSLSocketFactory.getDefault().createSocket() as SSLSocket).apply {
        sslParameters = sslParameters.apply {
          endpointIdentificationAlgorithm = "HTTPS"
          if (now.host.any(Char::isLetter)) serverNames = listOf(SNIHostName(now.host))
        }
      }
    }

    override fun createSocket(host: String?, port: Int) = unused()
    override fun createSocket(host: String?, port: Int, local: InetAddress?, localPort: Int) = unused()
    override fun createSocket(host: InetAddress?, port: Int) = unused()
    override fun createSocket(host: InetAddress?, port: Int, local: InetAddress?, localPort: Int) = unused()
    private fun unused(): Socket = throw UnsupportedOperationException()
  }

  /**
   * At the start of the app. The `fetch` of Expo makes its client together with its module, and a
   * client that was made before this would never hear of the proxy.
   */
  fun prepare(context: Context) {
    if (::client.isInitialized) return
    client = OkHttpClientProvider.createClientBuilder(context)
      .proxySelector(Selector)
      .dns(Names)
      .socketFactory(Sockets)
      .proxyAuthenticator { _, response ->
        val now = way
        val asked = response.request.header(LOGIN) != null
        if (!now.isOwn || !now.hasLogin || asked) null
        else response.request.newBuilder()
          .header(LOGIN, Credentials.basic(now.user, now.password, Charsets.UTF_8))
          .build()
      }
      .build()
    OkHttpClientProvider.setOkHttpClientFactory { client.newBuilder().build() }
    // SOCKS proxies are a part of Java, which asks here.
    Authenticator.setDefault(object : Authenticator() {
      override fun getPasswordAuthentication(): PasswordAuthentication? {
        val now = way
        val isOurs = now.mode == "socks5" && now.hasLogin && requestingPort == now.port
        return if (isOurs) PasswordAuthentication(now.user, now.password.toCharArray()) else null
      }
    })
  }

  fun use(next: Way) {
    way = next
    // Connections that are still open would go the old way.
    client.connectionPool.evictAll()
  }

  /** The proxy that Android uses for sites, or null. */
  fun systemProxy(): String? {
    val proxy = system?.select(URI(USUAL_SITE))?.firstOrNull() ?: return null
    val address = proxy.address() as? InetSocketAddress ?: return null
    val kind = if (proxy.type() == Proxy.Type.SOCKS) "socks5h" else "http"
    return "$kind://${address.hostString}:${address.port}"
  }

  /** Answers with "yes", "no", "no-proxy" or "proxy-login". */
  fun reach(address: String): String {
    val asking = plain().callTimeout(QUIET_SECONDS, TimeUnit.SECONDS).build()
    val hasProxy = Selector.select(URI(address)).first().type() != Proxy.Type.DIRECT
    return try {
      asking.newCall(Request.Builder().url(address).build()).execute().use {
        if (it.code == PROXY_LOGIN) "proxy-login" else if (it.code < BAD) "yes" else "no"
      }
    } catch (error: IOException) {
      val reasons = generateSequence<Throwable>(error) { it.cause }.take(5) + error.suppressed
      val said = reasons.joinToString(" ") { it.message.orEmpty() }
      when {
        !hasProxy -> "no"
        said.contains("authenti", ignoreCase = true) -> "proxy-login"
        error is ConnectException || error is UnknownHostException -> "no-proxy"
        said.contains("SOCKS") || said.contains("CONNECT") -> "no-proxy"
        way.isOwn && !answers(way) -> "no-proxy"
        else -> "no"
      }
    }
  }

  /** Java does not say for every kind of proxy that the proxy itself was the problem. */
  private fun answers(proxy: Way): Boolean = try {
    Sockets.createSocket().use {
      it.soTimeout = PROXY_MS
      it.connect(InetSocketAddress(proxy.host, proxy.port), PROXY_MS)
      (it as? SSLSocket)?.startHandshake()
    }
    true
  } catch (_: IOException) {
    false
  }

  /** Without the cookies and the cache of the requests that React Native makes. */
  private fun plain() = client.newBuilder().cache(null).cookieJar(CookieJar.NO_COOKIES)

  /** For files. A slow download may take as long as it needs. */
  fun open(address: String) = plain()
    .connectTimeout(QUIET_SECONDS, TimeUnit.SECONDS)
    .readTimeout(QUIET_SECONDS, TimeUnit.SECONDS)
    .build()
    .newCall(Request.Builder().url(address).header("User-Agent", "Grabmux").build())
    .execute()

  private const val LOGIN = "Proxy-Authorization"
  private const val PROXY_LOGIN = 407
  private const val BAD = 400
  private const val QUIET_SECONDS = 30L
  private const val PROXY_MS = 10_000
  private const val USUAL_SITE = "https://www.youtube.com/"
}
