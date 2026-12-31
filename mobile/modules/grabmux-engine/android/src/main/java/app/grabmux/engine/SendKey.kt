package app.grabmux.engine

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.net.Socket
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.MessageDigest
import java.security.Principal
import java.security.PrivateKey
import java.security.cert.X509Certificate
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLEngine
import javax.net.ssl.X509ExtendedKeyManager
import javax.net.ssl.X509TrustManager
import javax.security.auth.x500.X500Principal

/** The key and the certificate of this phone. They are the same whether it calls or listens, so one device has one fingerprint. */
internal object SendKey {
  private const val STORE = "AndroidKeyStore"
  private const val NAME = "grabmux-sending"
  private const val KIND = "EC"

  /** The fingerprint of the certificate of this phone. */
  fun me(): String = fingerprint(identity().second)

  fun fingerprint(certificate: X509Certificate): String =
    MessageDigest.getInstance("SHA-256").digest(certificate.encoded).joinToString("") { "%02x".format(it) }

  /** Encryption with this key. The other device is only let in if "trust" says so. */
  fun tls(trust: X509TrustManager): SSLContext {
    val (key, certificate) = identity()
    return SSLContext.getInstance("TLS").apply { init(arrayOf(Own(key, certificate)), arrayOf(trust), null) }
  }

  /** The key never leaves the key store of the phone. */
  @Synchronized
  private fun identity(): Pair<PrivateKey, X509Certificate> {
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
    return store.getKey(NAME, null) as PrivateKey to store.getCertificate(NAME) as X509Certificate
  }

  private class Own(private val key: PrivateKey, private val certificate: X509Certificate) : X509ExtendedKeyManager() {
    override fun chooseClientAlias(types: Array<String>?, issuers: Array<Principal>?, socket: Socket?) = NAME
    override fun chooseEngineClientAlias(types: Array<String>?, issuers: Array<Principal>?, engine: SSLEngine?) = NAME
    override fun getCertificateChain(alias: String?) = arrayOf(certificate)
    override fun getPrivateKey(alias: String?) = key
    override fun getClientAliases(type: String?, issuers: Array<Principal>?) = arrayOf(NAME)

    // Android asks once for each kind of key that it knows, and gives the certificate to every one that gets an answer.
    override fun chooseServerAlias(type: String?, issuers: Array<Principal>?, socket: Socket?): String? = nameFor(type)
    override fun chooseEngineServerAlias(type: String?, issuers: Array<Principal>?, engine: SSLEngine?): String? = nameFor(type)
    override fun getServerAliases(type: String?, issuers: Array<Principal>?): Array<String>? =
      nameFor(type)?.let { arrayOf(it) }

    private fun nameFor(type: String?): String? = NAME.takeIf { type == KIND }
  }
}
