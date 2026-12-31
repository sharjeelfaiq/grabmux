package app.grabmux.engine

import android.net.Uri
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** Backups with the files: handing them to Google Drive, and reading what the user has chosen there. */
class GrabmuxBackupModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val backup by lazy { Backup(context) }
  private val picking by lazy { Picking(context, REQUEST) }

  private suspend fun <T> inBackground(work: () -> T): T = withContext(Dispatchers.IO) { work() }

  override fun definition() = ModuleDefinition {
    Name("GrabmuxBackup")

    Function("hasDrive") { backup.hasDrive() }
    AsyncFunction("toDrive") { uris: List<String>, type: String ->
      backup.toDrive(uris.map(Uri::parse), type)
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("writeList") Coroutine { name: String, text: String ->
      inBackground { backup.writeList(name, text) }
    }

    // Null when the user goes back without choosing.
    AsyncFunction("pickFiles") { promise: Promise ->
      picking.askForSeveral(appContext.throwingActivity, Picking.FILES, promise) { files ->
        files.map { it.toString() }
      }
    }.runOnQueue(Queues.MAIN)
    OnActivityResult { _, answer -> picking.answer(answer.requestCode, answer.resultCode, answer.data) }
    AsyncFunction("describe") Coroutine { uris: List<String> ->
      inBackground { uris.map { backup.describe(picking.outside(it)) } }
    }
    AsyncFunction("take") Coroutine { uri: String, to: String ->
      inBackground { backup.take(picking.outside(uri), to) }
    }
    AsyncFunction("stop") Coroutine { -> inBackground { backup.stop() } }

    OnDestroy { backup.stop() }
  }

  private companion object {
    /** Another number than that of the other pickers, because each module hears every answer. */
    const val REQUEST = 7302
  }
}
