package app.grabmux.engine

import android.content.ClipData
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.database.Cursor
import android.media.MediaScannerConnection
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
  fun toDownloads(source: () -> InputStream, inside: String?, name: String, type: String): Map<String, String> {
    val folder = listOfNotNull(Environment.DIRECTORY_DOWNLOADS, FOLDER, inside).joinToString("/")
    val uri = namesFrom(folder, name).firstNotNullOfOrNull { placeInDownloads(folder, it, type) }
      ?: throw IOException("EIO: Android gave no place in Downloads")
    return fill(uri, source, name) {
      resolver.update(uri, ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }, null, null)
    }
  }

  /**
   * Null when Android refuses the name. Android 10 does so for a file that was deleted without its
   * media store, for example before Grabmux was installed again, and newer versions after 32 copies.
   */
  private fun placeInDownloads(folder: String, name: String, type: String): Uri? {
    val values = ContentValues().apply {
      put(MediaStore.Downloads.DISPLAY_NAME, name)
      put(MediaStore.Downloads.MIME_TYPE, type)
      put(MediaStore.Downloads.RELATIVE_PATH, folder)
      put(MediaStore.Downloads.IS_PENDING, 1)
    }
    return try {
      resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
    } catch (_: IllegalStateException) {
      null
    }
  }

  private fun isInDownloads(folder: String, name: String): Boolean =
    resolver.query(
      MediaStore.Downloads.EXTERNAL_CONTENT_URI,
      arrayOf(MediaStore.Downloads._ID),
      "${MediaStore.Downloads.DISPLAY_NAME} = ? AND ${MediaStore.Downloads.RELATIVE_PATH} = ?",
      arrayOf(name, "$folder/"),
      null,
    )?.use { it.count > 0 } ?: false

  /** The name itself, then "name (1).mp4" and so on, without those that Grabmux used already. */
  private fun namesFrom(folder: String, name: String): Sequence<String> {
    val stem = name.substringBeforeLast('.')
    val ending = name.removePrefix(stem)
    return sequenceOf(name) +
      (1..MOST_COPIES).asSequence().map { "$stem ($it)$ending" }.filterNot { isInDownloads(folder, it) }
  }

  /** The app that manages the folder also changes the name if there is such a file already. */
  fun toFolder(
    source: () -> InputStream,
    tree: String,
    inside: String?,
    name: String,
    type: String,
  ): Map<String, String> {
    // Each app that manages folders has its own errors for one that is gone.
    val uri = try {
      val root = rootOf(Uri.parse(tree))
      val folder = inside?.split("/")?.fold(root, ::folderIn) ?: root
      DocumentsContract.createDocument(resolver, folder, type, name)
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
    return mapOf("uri" to uri.toString(), "name" to (nameOf(uri) ?: name))
  }

  /** The folder with this name in another one. It is made if it is not there. */
  private fun folderIn(root: Uri, name: String): Uri {
    val children =
      DocumentsContract.buildChildDocumentsUriUsingTree(root, DocumentsContract.getDocumentId(root))
    val columns = arrayOf(
      DocumentsContract.Document.COLUMN_DOCUMENT_ID,
      DocumentsContract.Document.COLUMN_DISPLAY_NAME,
      DocumentsContract.Document.COLUMN_MIME_TYPE,
    )
    resolver.query(children, columns, null, null, null)?.use {
      while (it.moveToNext()) {
        val isFolder = it.getString(2) == DocumentsContract.Document.MIME_TYPE_DIR
        if (isFolder && it.getString(1) == name) {
          return DocumentsContract.buildDocumentUriUsingTree(root, it.getString(0))
        }
      }
    }
    return DocumentsContract.createDocument(resolver, root, DocumentsContract.Document.MIME_TYPE_DIR, name)
      ?: throw IOException("EACCES: the folder accepted no new folder")
  }

  /** Takes back a file that was just saved. False if it is still there. */
  fun takeBack(uri: String) = delete(Uri.parse(uri))

  private fun delete(uri: Uri) = try {
    if (DocumentsContract.isDocumentUri(context, uri)) DocumentsContract.deleteDocument(resolver, uri)
    else resolver.delete(uri, null, null) > 0
  } catch (_: Exception) {
    false
  }

  /** The file itself moves too, and Android gives it a number if there is one with this name already. */
  fun renameInDownloads(uri: Uri, name: String): Boolean {
    if (!setName(uri, name)) return false
    // Android 10 forgets the number in its own list.
    val real = fileInDownloads(uri)?.name
    if (real != null && real != nameOf(uri)) setName(uri, real)
    return true
  }

  private fun setName(uri: Uri, name: String) =
    resolver.update(uri, ContentValues().apply { put(MediaStore.Downloads.DISPLAY_NAME, name) }, null, null) > 0

  private fun fileInDownloads(uri: Uri): File? =
    ask(uri, MediaStore.MediaColumns.DATA) { getString(0) }?.let(::File)

  fun nameOf(uri: Uri): String? = ask(uri, OpenableColumns.DISPLAY_NAME) { getString(0) }

  /** Such as "Download/Grabmux/". */
  fun folderInDownloads(uri: Uri): String? = ask(uri, MediaStore.Downloads.RELATIVE_PATH) { getString(0) }

  /** Null if the file is not there any more. */
  fun bytes(uri: String): Double? = ask(Uri.parse(uri), OpenableColumns.SIZE) { getLong(0).toDouble() }

  /**
   * An app may change the date only of its own files in Downloads, by their path. The list of files that
   * Android keeps hears of it by a new look at the file.
   */
  fun setDate(uri: String, date: Double): Boolean {
    val file = fileInDownloads(Uri.parse(uri)) ?: return false
    if (!file.setLastModified(date.toLong())) return false
    MediaScannerConnection.scanFile(context, arrayOf(file.path), null, null)
    return true
  }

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

  /** The other app may read exactly these files, which are named a second time for that. */
  fun share(files: List<Uri>, type: String) = start(sharing(files, type))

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

  companion object {
    private const val FOLDER = "Grabmux"
    private const val MOST_COPIES = 500
    private const val STORAGE = "com.android.externalstorage.documents"
    private const val BUFFER = 1024 * 1024

    /** Android's own list of the apps that take these files. */
    fun sharing(files: List<Uri>, type: String): Intent {
      val intent = when (files.size) {
        1 -> Intent(Intent.ACTION_SEND).putExtra(Intent.EXTRA_STREAM, files[0])
        else -> Intent(Intent.ACTION_SEND_MULTIPLE).putParcelableArrayListExtra(Intent.EXTRA_STREAM, ArrayList(files))
      }
      intent.clipData = ClipData.newRawUri(null, files[0]).apply { files.drop(1).forEach { addItem(ClipData.Item(it)) } }
      return Intent.createChooser(intent.setType(type).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), null)
    }
  }
}
