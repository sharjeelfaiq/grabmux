package app.grabmux.engine

import android.content.Context
import android.os.Build
import android.system.Os
import android.util.Base64
import java.io.File
import java.io.IOException
import java.security.KeyStore
import java.util.zip.ZipInputStream

/**
 * The programs that came with the app. Android runs a program only from the folder where it
 * installed the app itself, so they are packed as if they were libraries.
 */
internal class EngineFiles(private val context: Context) {
  private val native = File(context.applicationInfo.nativeLibraryDir)
  private val root = File(context.filesDir, "engine")
  private val temporary = File(context.cacheDir, "engine")

  /** yt-dlp looks for FFmpeg by its usual name, so these links have the usual names. */
  private val links = File(root, "bin")
  private val certificates = File(root, "certificates.pem")

  /** Changes with every installation or update of the app. */
  private val installed: Long
    get() = context.packageManager.getPackageInfo(context.packageName, 0).lastUpdateTime
  private val home: File
    get() = File(root, "python-$installed")

  val runner = File(native, "libgrabmux_run.so")

  /** Unpacks what has to be real files. Quick when that was done before, unless it needs repair. */
  @Synchronized
  fun prepare(repair: Boolean): Map<String, String> {
    listOf(root, temporary, links).forEach { it.mkdirs() }
    if (repair || !home.isDirectory) {
      val unfinished = File(root, "python.new")
      unfinished.deleteRecursively()
      unpack("python-${Build.SUPPORTED_ABIS[0]}.zip", unfinished)
      File(unfinished, "yt-dlp").outputStream().use { target ->
        context.assets.open("yt-dlp").use { it.copyTo(target) }
      }
      root.listFiles { file -> file.name.startsWith("python-") }?.forEach { it.deleteRecursively() }
      if (!unfinished.renameTo(home)) throw IOException("The engine could not be put in its place")
    }
    // The installation folder has a new name after every update.
    val programs = mapOf("ffmpeg" to "ffmpeg", "ffprobe" to "ffprobe", "qjs" to "qjs")
    val paths = programs.mapValues { (name, library) ->
      val link = File(links, name)
      link.delete()
      Os.symlink(File(native, "libgrabmux_$library.so").path, link.path)
      link.path
    }
    writeCertificates()
    return paths + mapOf(
      "python" to File(native, "libgrabmux_python.so").path,
      "ytDlp" to File(home, "yt-dlp").path,
    )
  }

  /** Only programs from the app itself, never a file that was downloaded or chosen. */
  fun isOwnProgram(file: File): Boolean = file.canonicalFile.parentFile == native.canonicalFile

  /** What a program finds around it. Nothing comes from other apps. */
  fun environment(): Map<String, String> = mapOf(
    "HOME" to root.path,
    "TMPDIR" to temporary.path,
    "PATH" to links.path,
    "LD_LIBRARY_PATH" to native.path,
    "LANG" to "C.UTF-8",
    "PYTHONHOME" to home.path,
    "PYTHONUTF8" to "1",
    "PYTHONNOUSERSITE" to "1",
    "PYTHONDONTWRITEBYTECODE" to "1",
    "PYTHONUNBUFFERED" to "1",
    "SSL_CERT_FILE" to certificates.path,
  )

  private fun unpack(asset: String, target: File) {
    val folder = target.canonicalPath + File.separator
    ZipInputStream(context.assets.open(asset).buffered()).use { zip ->
      while (true) {
        val entry = zip.nextEntry ?: break
        val file = File(target, entry.name)
        if (!file.canonicalPath.startsWith(folder)) throw IOException("Unexpected name in $asset")
        if (entry.isDirectory) continue
        file.parentFile?.mkdirs()
        file.outputStream().use { zip.copyTo(it) }
        // Android wants code that is loaded from a file to be unchangeable.
        file.setReadOnly()
      }
    }
  }

  /** The authorities that this phone trusts, in the form that Python reads. */
  private fun writeCertificates() {
    val store = KeyStore.getInstance("AndroidCAStore").apply { load(null) }
    val text = store.aliases().asSequence()
      // Certificates that somebody added to the phone could be used to listen in.
      .filter { it.startsWith("system:") }
      .mapNotNull { store.getCertificate(it)?.encoded }
      .joinToString("") {
        "-----BEGIN CERTIFICATE-----\n${Base64.encodeToString(it, Base64.DEFAULT)}-----END CERTIFICATE-----\n"
      }
    if (certificates.isFile && certificates.readText() == text) return
    val new = File(root, "certificates.new")
    new.writeText(text)
    if (!new.renameTo(certificates)) throw IOException("The certificates could not be saved")
  }
}
