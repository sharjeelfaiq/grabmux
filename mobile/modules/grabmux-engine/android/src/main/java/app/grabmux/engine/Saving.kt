package app.grabmux.engine

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.database.Cursor
import android.net.Uri
import android.os.Environment
import android.provider.DocumentsContract
import android.provider.MediaStore
import android.provider.OpenableColumns
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.io.InputStream

/**
 * Finished videos, in the phone's Downloads or in a folder that the user chose. Android asks for
 * no permission for this: the app sees only its own files and the chosen folder.
 */
internal class Saving(private val context: Context) {
  private val resolver get() = context.contentResolver

  /** Android itself changes the name if there is such a file already. */
  fun toDownloads(source: () -> InputStream, name: String, type: String): Map<String, String> {
    val uri = namesFrom(name).firstNotNullOfOrNull { placeInDownloads(it, type) }
      ?: throw IOException("EIO: Android gave no place in Downloads")
    return fill(uri, source, name) {
      resolver.update(uri, ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }, null, null)
    }
  }

  /**
   * Null when Android refuses the name. Android 10 does so for a file that was deleted without its
   * media store, for example before Grabmux was installed again, and newer versions after 32 copies.
   */
  private fun placeInDownloads(name: String, type: String): Uri? {
    val values = ContentValues().apply {
      put(MediaStore.Downloads.DISPLAY_NAME, name)
      put(MediaStore.Downloads.MIME_TYPE, type)
      put(MediaStore.Downloads.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/$FOLDER")
      put(MediaStore.Downloads.IS_PENDING, 1)
    }
    return try {
      resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
    } catch (_: IllegalStateException) {
      null
    }
  }

  private fun isInDownloads(name: String): Boolean =
    resolver.query(
      MediaStore.Downloads.EXTERNAL_CONTENT_URI,
      arrayOf(MediaStore.Downloads._ID),
      "${MediaStore.Downloads.DISPLAY_NAME} = ? AND ${MediaStore.Downloads.RELATIVE_PATH} = ?",
      arrayOf(name, "${Environment.DIRECTORY_DOWNLOADS}/$FOLDER/"),
      null,
    )?.use { it.count > 0 } ?: false

  /** The name itself, then "name (1).mp4" and so on, without those that Grabmux used already. */
  private fun namesFrom(name: String): Sequence<String> {
    val stem = name.substringBeforeLast('.')
    val ending = name.removePrefix(stem)
    return sequenceOf(name) +
      (1..MOST_COPIES).asSequence().map { "$stem ($it)$ending" }.filterNot(::isInDownloads)
  }

  /** The app that manages the folder also changes the name if there is such a file already. */
  fun toFolder(source: () -> InputStream, tree: String, name: String, type: String): Map<String, String> {
    // Each app that manages folders has its own errors for one that is gone.
    val uri = try {
      DocumentsContract.createDocument(resolver, rootOf(Uri.parse(tree)), type, name)
    } catch (_: Exception) {
      null
    } ?: throw IOException("EACCES: the folder accepted no new file")
    return fill(uri, source, name) {}
  }

  /** Of copies during which Android ended the app. In Downloads, Android would keep them for a week. */
  fun deleteUnfinished() = change { files -> files.filterTo(mutableSetOf(), ::isLeftBehind) }

  /** A copy that cannot be deleted now is tried again the next time. */
  private fun isLeftBehind(uri: String) = !delete(Uri.parse(uri)) && bytes(uri) != null

  @Synchronized
  private fun change(files: (Set<String>) -> Set<String>): Boolean {
    val known = context.getSharedPreferences("saving", Context.MODE_PRIVATE)
    return known.edit().putStringSet("unfinished", files(known.getStringSet("unfinished", null).orEmpty())).commit()
  }

  private fun fill(uri: Uri, source: () -> InputStream, name: String, finish: () -> Unit): Map<String, String> {
    val unfinished = uri.toString()
    change { it + unfinished }
    var isLeft = false
    try {
      val target = resolver.openFileDescriptor(uri, "w") ?: throw IOException("EIO: the new file could not be opened")
      target.use {
        FileOutputStream(it.fileDescriptor).use { output ->
          source().use { input -> input.copyTo(output, BUFFER) }
          output.fd.sync()
        }
      }
      finish()
    } catch (error: Exception) {
      isLeft = isLeftBehind(unfinished)
      throw error
    } finally {
      if (!isLeft) change { it - unfinished }
    }
    return mapOf("uri" to uri.toString(), "name" to (ask(uri, OpenableColumns.DISPLAY_NAME) { getString(0) } ?: name))
  }

  private fun delete(uri: Uri) = try {
    if (DocumentsContract.isDocumentUri(context, uri)) DocumentsContract.deleteDocument(resolver, uri)
    else resolver.delete(uri, null, null) > 0
  } catch (_: Exception) {
    false
  }

  /** Null if the file is not there any more. */
  fun bytes(uri: String): Double? = ask(Uri.parse(uri), OpenableColumns.SIZE) { getLong(0).toDouble() }

  private fun <T> ask(uri: Uri, column: String, read: Cursor.() -> T): T? = try {
    resolver.query(uri, arrayOf(column), null, null, null)?.use { if (it.moveToFirst()) it.read() else null }
  } catch (_: Exception) {
    null
  }

  /** What is known about a chosen folder, or null if it is gone or may not be used any more. */
  fun folder(tree: String): Map<String, Any?>? {
    val uri = Uri.parse(tree)
    if (resolver.persistedUriPermissions.none { it.uri == uri && it.isWritePermission }) return null
    val root = rootOf(uri)
    val name = ask(root, DocumentsContract.Document.COLUMN_DISPLAY_NAME) { getString(0) } ?: return null
    // Downloads of Android 10 still names a folder that was deleted, but no longer as a folder.
    val type = ask(root, DocumentsContract.Document.COLUMN_MIME_TYPE) { getString(0) }
    if (type != DocumentsContract.Document.MIME_TYPE_DIR) return null
    return mapOf("name" to name, "path" to pathOf(uri), "freeBytes" to volumeOf(uri)?.let { Files.freeBytes(it.path) })
  }

  /** Keeps the permission for the folder, also after the phone restarts. */
  fun keep(uri: Uri): String {
    resolver.takePersistableUriPermission(
      uri,
      Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION,
    )
    return uri.toString()
  }

  private fun rootOf(tree: Uri): Uri =
    DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree))

  /** Such as "Movies/Clips". Only the phone's own storage and memory cards have a readable path. */
  private fun pathOf(tree: Uri): String? =
    if (tree.authority == STORAGE) DocumentsContract.getTreeDocumentId(tree).substringAfter(':').ifEmpty { null } else null

  /** The app's own folder on the same memory, to ask how much room there is. */
  private fun volumeOf(tree: Uri): File? {
    if (tree.authority != STORAGE) return null
    val volume = DocumentsContract.getTreeDocumentId(tree).substringBefore(':')
    val own = context.getExternalFilesDirs(null).filterNotNull()
    return if (volume == "primary") own.firstOrNull() else own.find { it.path.contains("/$volume/") }
  }

  /** Opens a saved file in the app that the user has for it. */
  fun open(uri: String, type: String) = start(
    Intent(Intent.ACTION_VIEW).setDataAndType(Uri.parse(uri), type).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION),
  )

  fun share(uri: String, type: String) = start(
    Intent.createChooser(
      Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM, Uri.parse(uri))
        .apply { clipData = android.content.ClipData.newRawUri(null, Uri.parse(uri)) }
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION),
      null,
    ),
  )

  /** Opens the phone's file app in the folder with the videos. */
  fun showFolder(tree: String?) {
    val folder =
      if (tree != null) rootOf(Uri.parse(tree))
      else DocumentsContract.buildDocumentUri(STORAGE, "primary:${Environment.DIRECTORY_DOWNLOADS}/$FOLDER")
    try {
      start(
        Intent(Intent.ACTION_VIEW).setDataAndType(folder, DocumentsContract.Document.MIME_TYPE_DIR)
          .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION),
      )
    } catch (_: Exception) {
      start(Intent(android.app.DownloadManager.ACTION_VIEW_DOWNLOADS))
    }
  }

  private fun start(intent: Intent) = context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))

  private companion object {
    const val FOLDER = "Grabmux"
    const val MOST_COPIES = 500
    const val STORAGE = "com.android.externalstorage.documents"
    const val BUFFER = 1024 * 1024
  }
}
