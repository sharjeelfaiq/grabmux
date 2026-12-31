package app.grabmux.engine

import android.content.ContentUris
import android.content.Context
import android.database.Cursor
import android.net.Uri
import android.provider.DocumentsContract
import android.provider.MediaStore
import java.io.IOException
import java.io.InputStream

/** The files behind the list of saved videos. */
internal class SavedFiles(private val context: Context, private val saving: Saving) {
  private val resolver get() = context.contentResolver

  /** Null for each one that is not there. Asking for every single one takes seconds for a long list. */
  fun sizes(uris: List<String>): List<Double?> {
    val files = uris.map(Uri::parse)
    val lists = files.groupingBy(::listWith).eachCount()
      .filter { (list, count) -> list != null && count > FEW }
      .mapValues { (list) -> list?.let(::sizesIn) }
    return files.map { file ->
      val sizes = lists[listWith(file)]
      val listed = sizes?.get(idOf(file))
      if (sizes == null || listed == 0.0) saving.bytes(file.toString()) else listed
    }
  }

  private fun isDocument(file: Uri) = file.authority == STORAGE

  private fun idOf(file: Uri): String? =
    if (isDocument(file)) DocumentsContract.getDocumentId(file) else file.lastPathSegment

  /** What lists this file together with others: Downloads, or a folder of the phone's own storage. */
  private fun listWith(file: Uri): Uri? = when {
    file.authority == MediaStore.AUTHORITY -> MediaStore.Downloads.EXTERNAL_CONTENT_URI
    isDocument(file) && DocumentsContract.isTreeUri(file) ->
      DocumentsContract.buildChildDocumentsUriUsingTree(
        file,
        folderOf(DocumentsContract.getDocumentId(file)),
      )
    else -> null
  }

  /** "primary:Movies/a.mp4" is in "primary:Movies", and "primary:a.mp4" in "primary:". */
  private fun folderOf(id: String) =
    if ('/' in id) id.substringBeforeLast('/') else id.substringBefore(':') + ":"

  private fun sizesIn(list: Uri): Map<String, Double>? {
    val columns =
      if (isDocument(list)) arrayOf(DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_SIZE)
      else arrayOf(MediaStore.Downloads._ID, MediaStore.Downloads.SIZE)
    return try {
      resolver.query(list, columns, null, null, null)?.use { rows ->
        buildMap { while (rows.moveToNext()) put(rows.getString(0), rows.getLong(1).toDouble()) }
      }
    } catch (_: Exception) {
      null
    }
  }

  /**
   * What is there in place of a file that Grabmux saved at this time. An address in Downloads always means
   * the same file. In a chosen folder it is only a name, so a folder or a newer file there is another one.
   */
  private fun whatIsThere(uri: String, savedAt: Double): String {
    if (saving.bytes(uri) == null) return "missing"
    val file = Uri.parse(uri)
    if (!DocumentsContract.isDocumentUri(context, file)) return OURS
    val columns = arrayOf(
      DocumentsContract.Document.COLUMN_MIME_TYPE,
      DocumentsContract.Document.COLUMN_LAST_MODIFIED,
    )
    val isOurs = try {
      resolver.query(file, columns, null, null, null)?.use { it.moveToFirst() && isFileFrom(it, savedAt) }
    } catch (_: Exception) {
      null
    }
    return if (isOurs == true) OURS else "another"
  }

  fun isOurs(uri: String, savedAt: Double) = whatIsThere(uri, savedAt) == OURS

  /** For a program, which cannot open such an address itself. */
  fun open(uri: String): InputStream {
    val file = Uri.parse(uri)
    if (file.scheme != "content") throw IOException("Only saved files can be opened")
    return resolver.openInputStream(file) ?: throw IOException("The file could not be opened")
  }

  /** Everything but such a file stays. */
  fun delete(uri: String, savedAt: Double): String {
    val found = whatIsThere(uri, savedAt)
    if (found != OURS) return found
    return if (saving.takeBack(uri)) "deleted" else "refused"
  }

  /** Android itself adds a number if there is a file with this name already. */
  fun rename(uri: String, savedAt: Double, name: String): Map<String, String> {
    val found = whatIsThere(uri, savedAt)
    if (found != OURS) return mapOf("state" to found)
    val file = Uri.parse(uri)
    val renamed = try {
      // Its own file would be in the way, and it would get a number.
      if (saving.nameOf(file) == name) file
      else if (DocumentsContract.isDocumentUri(context, file)) renameInFolder(file, name)
      else file.takeIf { saving.renameInDownloads(it, name) }
    } catch (_: Exception) {
      null
    } ?: return mapOf("state" to "refused")
    return mapOf("state" to "renamed", "uri" to renamed.toString(), "name" to (saving.nameOf(renamed) ?: name))
  }

  private fun renameInFolder(file: Uri, name: String): Uri? {
    val namesThere = { documentsWith(file).map { it.getValue("name") } }
    return FreeNames(resolver).inFolder(name, namesThere) {
      try {
        DocumentsContract.renameDocument(resolver, file, it)
      } catch (_: Exception) {
        null
      }
    }
  }

  /** The other files in the same folder whose names begin like this. */
  fun beside(uri: String, start: String): List<Map<String, String>> {
    val file = Uri.parse(uri)
    val all = if (isDocument(file)) documentsWith(file) else own(saving.folderInDownloads(file))
    return all.filter { it.getValue("name").startsWith(start) && it["uri"] != uri }
  }

  private fun documentsWith(file: Uri): List<Map<String, String>> {
    val list = listWith(file) ?: return emptyList()
    val columns = arrayOf(
      DocumentsContract.Document.COLUMN_DOCUMENT_ID,
      DocumentsContract.Document.COLUMN_DISPLAY_NAME,
    )
    return try {
      resolver.query(list, columns, null, null, null)?.use { rows ->
        buildList<Map<String, String>> {
          while (rows.moveToNext()) {
            val uri = DocumentsContract.buildDocumentUriUsingTree(file, rows.getString(0))
            add(mapOf("uri" to uri.toString(), "name" to rows.getString(1)))
          }
        }
      } ?: emptyList()
    } catch (_: Exception) {
      emptyList()
    }
  }

  private fun isFileFrom(row: Cursor, savedAt: Double) =
    row.getString(0) != DocumentsContract.Document.MIME_TYPE_DIR && row.getLong(1) <= savedAt + SPARE_MS

  /** Those in Downloads that this installation saved, or only in one folder. Android shows an app no others. */
  fun own(folder: String? = null): List<Map<String, String>> {
    val list = MediaStore.Downloads.EXTERNAL_CONTENT_URI
    val columns = arrayOf(MediaStore.Downloads._ID, MediaStore.Downloads.DISPLAY_NAME)
    val only = folder?.let { "${MediaStore.Downloads.RELATIVE_PATH} = ?" }
    return resolver.query(list, columns, only, folder?.let { arrayOf(it) }, null)?.use { rows ->
      buildList {
        while (rows.moveToNext()) {
          val uri = ContentUris.withAppendedId(list, rows.getLong(0))
          add(mapOf("uri" to uri.toString(), "name" to rows.getString(1)))
        }
      }
    }.orEmpty()
  }

  private companion object {
    const val STORAGE = "com.android.externalstorage.documents"
    const val OURS = "ours"
    const val FEW = 10
    /** Between the end of a download and its place in the history. */
    const val SPARE_MS = 60_000
  }
}
