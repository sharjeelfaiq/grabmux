package app.grabmux.engine

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.DocumentsContract
import android.provider.DocumentsContract.Document
import android.util.Base64
import android.util.Size
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileNotFoundException
import java.io.IOException
import java.io.InputStream

/**
 * The photos and videos that WhatsApp keeps of the statuses the user has watched. The user gives the
 * folder in Android's own picker, and Grabmux may only read there. Nothing in it is ever changed.
 */
internal class Statuses(private val context: Context) {
  private val resolver get() = context.contentResolver
  /** The apps whose folder was given once, so that an access that was taken back can be explained. */
  private val given get() = context.getSharedPreferences("statuses", Context.MODE_PRIVATE)

  fun installed(): List<String> = APPS.keys.filter { app ->
    try {
      context.packageManager.getPackageInfo(app, 0)
      true
    } catch (_: Exception) {
      false
    }
  }

  /** Android's picker, open at the folder of the app, so that one press is enough. */
  fun picker(app: String): Intent {
    val folder = APPS.getValue(app)
    val storage = Environment.getExternalStorageDirectory()
    // WhatsApp moved its folder for Android 11. Some older phones have it in the new place too.
    val inMedia = "Android/media/$app/$folder"
    val place = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R || File(storage, inMedia).exists()) inMedia else folder
    return Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
      .putExtra(DocumentsContract.EXTRA_INITIAL_URI, DocumentsContract.buildDocumentUri(STORAGE, "primary:$place"))
  }

  /** False, and nothing is kept, if this is not a folder of the app. */
  fun keep(app: String, tree: Uri): Boolean {
    if (!isOf(app, tree)) return false
    val old = treeOf(app)
    // The old access is given back only when Android has given the new one.
    resolver.takePersistableUriPermission(tree, Intent.FLAG_GRANT_READ_URI_PERMISSION)
    if (old != null && old != tree) {
      resolver.releasePersistableUriPermission(old, Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    given.edit().putString(app, tree.toString()).apply()
    return true
  }

  /** The newest first. Without a list, the state says why there is none. */
  fun list(app: String): Map<String, Any> {
    val tree = treeOf(app)
      ?: return mapOf("state" to if (given.contains(app)) "taken-back" else "not-chosen")
    val files = try {
      val folders = statusFolders(tree, DocumentsContract.getTreeDocumentId(tree), nameOf(tree), 0)
      if (folders.isEmpty()) return mapOf("state" to "missing")
      folders.flatMap { children(tree, it) }
    } catch (error: Exception) {
      // Some versions of Android call a folder that is gone a wrong argument.
      val isGone = error is FileNotFoundException || error is IllegalArgumentException
      return mapOf("state" to if (isGone) "missing" else "failed")
    }
    val items = files
      .filter { it.type.startsWith("image/") || it.type.startsWith("video/") }
      .sortedByDescending { it.changedAt }
      .map {
        mapOf(
          "uri" to DocumentsContract.buildDocumentUriUsingTree(tree, it.id).toString(),
          "name" to it.name,
          "type" to it.type,
          "changedAt" to it.changedAt.toDouble(),
        )
      }
    return mapOf("state" to "found", "items" to items)
  }

  /** Each app that manages folders has its own errors for a file that is gone. */
  fun open(uri: String): InputStream = try {
    resolver.openInputStream(Uri.parse(uri))
  } catch (_: Exception) {
    null
  } ?: throw IOException("ENOENT: the status is gone")

  /** A small JPEG as Base64, or null if Android can make none. It is not kept as a file. */
  fun picture(uri: String): String? = try {
    val file = Uri.parse(uri)
    val isVideo = resolver.getType(file)?.startsWith("video/") == true
    val small = if (isVideo) frameOf(file) else resolver.loadThumbnail(file, Size(PICTURE, PICTURE), null)
    small?.let { picture ->
      ByteArrayOutputStream().use {
        picture.compress(Bitmap.CompressFormat.JPEG, 80, it)
        Base64.encodeToString(it.toByteArray(), Base64.NO_WRAP)
      }
    }
  } catch (_: Exception) {
    null
  }

  /** Android makes small pictures only of photos in such a folder. */
  private fun frameOf(video: Uri): Bitmap? {
    val reader = MediaMetadataRetriever()
    return try {
      reader.setDataSource(context, video)
      reader.getScaledFrameAtTime(0, MediaMetadataRetriever.OPTION_CLOSEST_SYNC, PICTURE, PICTURE)
    } finally {
      reader.release()
    }
  }

  private fun treeOf(app: String): Uri? {
    val wanted = given.getString(app, null) ?: return null
    return resolver.persistedUriPermissions.find { it.isReadPermission && it.uri.toString() == wanted }?.uri
  }

  private fun nameOf(tree: Uri) = DocumentsContract.getTreeDocumentId(tree).substringAfterLast('/').substringAfter(':')

  /** Both apps have folders with the same names inside, so the path has to name the right one. */
  private fun isOf(app: String, tree: Uri): Boolean {
    if (tree.authority != STORAGE) return false
    val path = DocumentsContract.getTreeDocumentId(tree).substringAfter(':').split('/')
    return app in path || APPS.getValue(app) in path
  }

  /** Looks only into folders with the names that WhatsApp uses, never through the user's own ones. */
  private fun statusFolders(tree: Uri, id: String, name: String, depth: Int): List<String> {
    if (name == STATUSES) return listOf(id)
    if (depth > DEEPEST) return emptyList()
    return children(tree, id)
      .filter { it.type == Document.MIME_TYPE_DIR && (name == ACCOUNTS || it.name in WAY || it.name in APPS.values) }
      .flatMap { statusFolders(tree, it.id, it.name, depth + 1) }
  }

  private data class Child(val id: String, val name: String, val type: String, val changedAt: Long)

  private fun children(tree: Uri, id: String): List<Child> {
    val columns = arrayOf(
      Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME, Document.COLUMN_MIME_TYPE, Document.COLUMN_LAST_MODIFIED,
    )
    val uri = DocumentsContract.buildChildDocumentsUriUsingTree(tree, id)
    return resolver.query(uri, columns, null, null, null)?.use {
      buildList {
        while (it.moveToNext()) add(Child(it.getString(0), it.getString(1) ?: "", it.getString(2) ?: "", it.getLong(3)))
      }
    } ?: emptyList()
  }

  private companion object {
    /** The app and the name of its folder. */
    val APPS = mapOf("com.whatsapp" to "WhatsApp", "com.whatsapp.w4b" to "WhatsApp Business")
    const val STATUSES = ".Statuses"
    const val ACCOUNTS = "accounts"
    val WAY = setOf("Media", ACCOUNTS, STATUSES)
    const val DEEPEST = 6
    const val PICTURE = 320
    const val STORAGE = "com.android.externalstorage.documents"
  }
}
