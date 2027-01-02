package app.grabmux.engine

import android.net.Network
import expo.modules.kotlin.exception.CodedException
import java.io.IOException
import java.net.Proxy
import java.security.cert.CertificateException
import java.security.cert.X509Certificate
import java.util.concurrent.TimeUnit
import javax.net.ssl.X509TrustManager
import okhttp3.CookieJar
import okhttp3.MediaType
import okhttp3.OkHttpClient
import okhttp3.Protocol
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okio.BufferedSink

/** The number is that with which the other device answered, or with which this one refuses. Without one, there was no answer. */
internal class LineException(status: Int?) :
  CodedException("LINE_${status ?: 0}", "The answer was ${status ?: "nothing"}", null)

/** Where the device is that listens, and the fingerprint of the certificate that it has to have. */
internal data class Pc(val host: String, val port: Int, val pin: String)

/**
 * Talks to Grabmux on a PC or another phone in the same home network, over TLS 1.3. This is the side that calls. The one
 * that listens is Door.kt. Both know each other by their certificates, see shared/src/backend/send/.
 */
internal class Sending(
  private val files: MovingFiles,
  /** The network that leads to an address, or null to leave the way to Android. */
  private val wayTo: (String) -> Network?,
) {
  /** One for each device and each network that leads to it, so that nothing goes on over a Wi-Fi that is gone. */
  private val clients = HashMap<Pair<String, Network?>, OkHttpClient>()

  fun call(pc: Pc, name: String, text: String): String {
    val request = Request.Builder().url(address(pc, "call/$name")).post(text.toRequestBody())
    // The PC works out the checksum of a large file before it answers.
    val patience = if (name == "sum" || name == "finish") LONG_SECONDS else QUIET_SECONDS
    val client = clientFor(pc).newBuilder().readTimeout(patience, TimeUnit.SECONDS).build()
    // Only what the PC offers can be long, and it is asked for after pairing.
    val most = if (name == "offer") LONG_ANSWER else SHORT_ANSWER
    return ask(client, request.build()) {
      val answer = it.body!!.source()
      if (answer.request(most + 1)) throw IOException("The answer is too long")
      answer.readUtf8()
    }
  }

  /** Adds the rest of a file of the PC to the one that is here. */
  fun get(pc: Pc, path: String, file: String, from: Long, total: Long, moved: (Long) -> Unit) {
    val request = Request.Builder().url(address(pc, "file/$path?from=$from")).build()
    ask(clientFor(pc), request) { response ->
      files.append(response.body!!.byteStream(), file, from, total, moved)
    }
  }

  fun put(pc: Pc, path: String, file: String, from: Long, total: Long, moved: (Long) -> Unit) {
    val body = object : RequestBody() {
      override fun contentType(): MediaType? = null
      override fun contentLength() = total - from
      override fun isOneShot() = true
      override fun writeTo(sink: BufferedSink): Unit =
        files.read(file, from, total, moved) { buffer, size -> sink.write(buffer, 0, size) }
    }
    ask(clientFor(pc), Request.Builder().url(address(pc, "file/$path?from=$from")).put(body).build()) {}
  }

  /** Ends everything that is running. */
  fun stop() {
    val open = synchronized(clients) { clients.values.toList().also { clients.clear() } }
    for (client in open) {
      client.dispatcher.cancelAll()
      client.connectionPool.evictAll()
    }
  }

  /** Ends the connections that nobody uses now. */
  fun letGo() {
    val open = synchronized(clients) { clients.values.toList() }
    for (client in open) client.connectionPool.evictAll()
  }

  private fun address(pc: Pc, path: String) = "https://${pc.host}:${pc.port}/$path"

  private fun <T> ask(client: OkHttpClient, request: Request, read: (Response) -> T): T = try {
    client.newCall(request).execute().use {
      if (it.code != OK) throw LineException(it.code)
      read(it)
    }
  } catch (_: IOException) {
    throw LineException(null)
  }

  private fun clientFor(pc: Pc): OkHttpClient {
    val network = wayTo(pc.host)
    return synchronized(clients) { clients.getOrPut(pc.pin to network) { newClient(pc.pin, network) } }
  }

  /** The proxy of the user is for the internet, and never for this. */
  private fun newClient(pin: String, network: Network?): OkHttpClient {
    val trust = OnlyThis(pin)
    return OkHttpClient.Builder()
      .apply { network?.let { socketFactory(it.socketFactory) } }
      .sslSocketFactory(SendKey.tls(trust).socketFactory, trust)
      // The name says nothing in a home network. The fingerprint of the certificate says everything.
      .hostnameVerifier { _, _ -> true }
      .protocols(listOf(Protocol.HTTP_1_1))
      .proxy(Proxy.NO_PROXY)
      .cookieJar(CookieJar.NO_COOKIES)
      .followRedirects(false)
      .followSslRedirects(false)
      .connectTimeout(CONNECT_SECONDS, TimeUnit.SECONDS)
      .readTimeout(QUIET_SECONDS, TimeUnit.SECONDS)
      .writeTimeout(QUIET_SECONDS, TimeUnit.SECONDS)
      .build()
  }

  private class OnlyThis(private val pin: String) : X509TrustManager {
    override fun checkServerTrusted(chain: Array<X509Certificate>, authType: String?) {
      if (chain.isEmpty() || SendKey.fingerprint(chain[0]) != pin) throw CertificateException("Another device")
    }

    override fun checkClientTrusted(chain: Array<X509Certificate>?, authType: String?) =
      throw CertificateException("Only for the side that calls")

    override fun getAcceptedIssuers(): Array<X509Certificate> = emptyArray()
  }

  private companion object {
    const val OK = 200
    const val CONNECT_SECONDS = 4L
    const val QUIET_SECONDS = 20L
    const val LONG_SECONDS = 300L
    const val SHORT_ANSWER = 10_000L
    const val LONG_ANSWER = 12_000_000L
  }
}
