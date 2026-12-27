package app.grabmux.engine

import android.content.Context
import android.net.Uri
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import expo.modules.kotlin.exception.CodedException
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.IOException
import java.io.InputStream
import java.net.Proxy
import java.net.Socket
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.MessageDigest
import java.security.Principal
import java.security.PrivateKey
import java.security.cert.CertificateException
import java.security.cert.X509Certificate
import java.util.concurrent.TimeUnit
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLEngine
import javax.net.ssl.X509ExtendedKeyManager
import javax.net.ssl.X509TrustManager
import javax.security.auth.x500.X500Principal
import okhttp3.CookieJar
import okhttp3.MediaType
import okhttp3.OkHttpClient
import okhttp3.Protocol
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okio.BufferedSink

/** The number is that with which the PC answered. Without one, it did not answer. */
internal class LineException(status: Int?) :
  CodedException("LINE_${status ?: 0}", "The PC answered with ${status ?: "nothing"}", null)

/** This phone has no room for the file, or it cannot be written. */
internal class NotWrittenException(cause: IOException) :
  CodedException("NOT_WRITTEN", cause.message ?: "The file could not be written", cause)

/** Where a PC is, and the fingerprint of the certificate that it has to have. */
internal data class Pc(val host: String, val port: Int, val pin: String)

/**
 * Talks to Grabmux on a PC in the same home network, over TLS 1.3. The phone only asks and never listens.
 * Both sides know each other by their certificates, see shared/src/backend/send/.
 */
internal class Sending(private val context: Context) {
  private var last: Pair<String, OkHttpClient>? = null

  /** The fingerprint of the certificate of this phone. */
  fun me(): String = fingerprint(identity().second)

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
      FileOutputStream(file, true).use { target ->
        copy(response.body!!.byteStream(), from, total, moved) { buffer, size ->
          try {
            target.write(buffer, 0, size)
          } catch (error: IOException) {
            throw NotWrittenException(error)
          }
        }
      }
    }
  }

  fun put(pc: Pc, path: String, file: String, from: Long, total: Long, moved: (Long) -> Unit) {
    val body = object : RequestBody() {
      override fun contentType(): MediaType? = null
      override fun contentLength() = total - from
      override fun isOneShot() = true
      override fun writeTo(sink: BufferedSink) {
        open(file).use { source ->
          skip(source, from)
          copy(source, from, total, moved) { buffer, size -> sink.write(buffer, 0, size) }
        }
      }
    }
    ask(clientFor(pc), Request.Builder().url(address(pc, "file/$path?from=$from")).put(body).build()) {}
  }

  /** The SHA-256 of a saved file, or of one in the app's own folders. */
  fun sum(file: String): String = open(file).use { Files.sha256(it) }

  /** Ends everything that is running. */
  fun stop() {
    val client = synchronized(this) { last?.second.also { last = null } } ?: return
    client.dispatcher.cancelAll()
    client.connectionPool.evictAll()
  }

  private fun open(file: String): InputStream {
    if (file.startsWith("/")) return FileInputStream(File(file))
    return context.contentResolver.openInputStream(Uri.parse(file)) ?: throw IOException("The file is not there")
  }

  private fun skip(source: InputStream, bytes: Long) {
    var left = bytes
    while (left > 0) {
      val skipped = source.skip(left)
      if (skipped <= 0) throw IOException("The file is shorter than before")
      left -= skipped
    }
  }

  /** Never more than was announced. */
  private fun copy(
    source: InputStream,
    from: Long,
    total: Long,
    moved: (Long) -> Unit,
    write: (ByteArray, Int) -> Unit,
  ) {
    val buffer = ByteArray(BUFFER)
    var bytes = from
    while (true) {
      val size = source.read(buffer)
      if (size < 0) break
      if (bytes + size > total) throw IOException("The file is longer than announced")
      write(buffer, size)
      bytes += size
      moved(bytes)
    }
    if (bytes < total) throw IOException("The file has ended too early")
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

  /** The proxy of the user is for the internet, and never for this. */
  private fun clientFor(pc: Pc): OkHttpClient = synchronized(this) {
    last?.takeIf { it.first == pc.pin }?.let { return it.second }
    val trust = OnlyThis(pc.pin)
    val (key, certificate) = identity()
    val tls = SSLContext.getInstance("TLS").apply { init(arrayOf(Own(key, certificate)), arrayOf(trust), null) }
    val client = OkHttpClient.Builder()
      .sslSocketFactory(tls.socketFactory, trust)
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
    last = pc.pin to client
    client
  }

  private class OnlyThis(private val pin: String) : X509TrustManager {
    override fun checkServerTrusted(chain: Array<X509Certificate>, authType: String?) {
      if (chain.isEmpty() || fingerprint(chain[0]) != pin) throw CertificateException("Another device")
    }

    override fun checkClientTrusted(chain: Array<X509Certificate>?, authType: String?) =
      throw CertificateException("This phone never listens")

    override fun getAcceptedIssuers(): Array<X509Certificate> = emptyArray()
  }

  private class Own(private val key: PrivateKey, private val certificate: X509Certificate) : X509ExtendedKeyManager() {
    override fun chooseClientAlias(types: Array<String>?, issuers: Array<Principal>?, socket: Socket?) = NAME
    override fun chooseEngineClientAlias(types: Array<String>?, issuers: Array<Principal>?, engine: SSLEngine?) = NAME
    override fun getCertificateChain(alias: String?) = arrayOf(certificate)
    override fun getPrivateKey(alias: String?) = key
    override fun getClientAliases(type: String?, issuers: Array<Principal>?) = arrayOf(NAME)
    override fun getServerAliases(type: String?, issuers: Array<Principal>?): Array<String>? = null
    override fun chooseServerAlias(type: String?, issuers: Array<Principal>?, socket: Socket?): String? = null
  }

  private companion object {
    const val STORE = "AndroidKeyStore"
    const val NAME = "grabmux-sending"
    const val OK = 200
    const val BUFFER = 64 * 1024
    const val CONNECT_SECONDS = 4L
    const val QUIET_SECONDS = 20L
    const val LONG_SECONDS = 300L
    const val SHORT_ANSWER = 10_000L
    const val LONG_ANSWER = 12_000_000L

    /** The key never leaves the key store of the phone. */
    fun identity(): Pair<PrivateKey, X509Certificate> = synchronized(this) {
      val store = KeyStore.getInstance(STORE).apply { load(null) }
      if (!store.containsAlias(NAME)) {
        KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, STORE).run {
          initialize(
            KeyGenParameterSpec.Builder(NAME, KeyProperties.PURPOSE_SIGN)
              .setDigests(KeyProperties.DIGEST_NONE, KeyProperties.DIGEST_SHA256)
              .setCertificateSubject(X500Principal("CN=Grabmux"))
              .build(),
          )
          generateKeyPair()
        }
      }
      store.getKey(NAME, null) as PrivateKey to store.getCertificate(NAME) as X509Certificate
    }

    fun fingerprint(certificate: X509Certificate): String =
      MessageDigest.getInstance("SHA-256").digest(certificate.encoded).joinToString("") { "%02x".format(it) }
  }
}
