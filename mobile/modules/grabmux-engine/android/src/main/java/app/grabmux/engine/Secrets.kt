package app.grabmux.engine

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Encrypts the optional YouTube sign-in with a key that never leaves the phone's key store. */
internal object Secrets {
  private const val STORE = "AndroidKeyStore"
  private const val NAME = "grabmux-session"
  private const val CIPHER = "AES/GCM/NoPadding"
  private const val START_BYTES = 12
  private const val CHECK_BITS = 128

  private fun key(): SecretKey {
    val store = KeyStore.getInstance(STORE).apply { load(null) }
    (store.getKey(NAME, null) as? SecretKey)?.let { return it }
    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, STORE)
    generator.init(
      KeyGenParameterSpec.Builder(NAME, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
        .build(),
    )
    return generator.generateKey()
  }

  fun encrypt(text: String): ByteArray {
    val cipher = Cipher.getInstance(CIPHER).apply { init(Cipher.ENCRYPT_MODE, key()) }
    return cipher.iv + cipher.doFinal(text.encodeToByteArray())
  }

  fun decrypt(data: ByteArray): String {
    val start = GCMParameterSpec(CHECK_BITS, data, 0, START_BYTES)
    val cipher = Cipher.getInstance(CIPHER).apply { init(Cipher.DECRYPT_MODE, key(), start) }
    return cipher.doFinal(data, START_BYTES, data.size - START_BYTES).decodeToString()
  }
}
