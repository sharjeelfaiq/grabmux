package app.grabmux.engine

import android.content.ContentResolver
import android.database.Cursor
import android.net.Uri
import android.provider.DocumentsContract
import java.io.IOException

/** New files in a folder that the user chose. The app that manages the folder makes them. */
internal class NewDocuments(private val resolver: ContentResolver) {
  /** That app also changes the name if there is such a file already. Null when the folder is gone or takes nothing. */
  fun make(root: Uri, inside: String?, name: String, type: String): Uri? = try {
    val folder = inside?.split("/")?.fold(root, ::folderIn) ?: root
    FreeNames(resolver).inFolder(name, { namesIn(folder) }) { create(folder, type, it) }
  } catch (_: Exception) {
    // Each app that manages folders has its own errors for one that is gone.
    null
  }

  private fun create(folder: Uri, type: String, name: String): Uri? = try {
    DocumentsContract.createDocument(resolver, folder, type, name)
  } catch (_: Exception) {
    null
  }

  /** What is in a folder: the place, the name and the type of each. */
  private fun childrenOf(root: Uri): Cursor? {
    val children =
      DocumentsContract.buildChildDocumentsUriUsingTree(root, DocumentsContract.getDocumentId(root))
    val columns = arrayOf(
      DocumentsContract.Document.COLUMN_DOCUMENT_ID,
      DocumentsContract.Document.COLUMN_DISPLAY_NAME,
      DocumentsContract.Document.COLUMN_MIME_TYPE,
    )
    return resolver.query(children, columns, null, null, null)
  }

  private fun namesIn(folder: Uri): List<String> =
    childrenOf(folder)?.use { buildList { while (it.moveToNext()) add(it.getString(1)) } }.orEmpty()

  /** The folder with this name in another one. It is made if it is not there. */
  private fun folderIn(root: Uri, name: String): Uri {
    childrenOf(root)?.use {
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
}
