package app.grabmux.engine

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.view.WindowCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.jstasks.HeadlessJsTaskContext
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.IOException
import java.util.UUID
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** What React Native cannot do by itself: start programs, work with files, and talk to Android. */
class GrabmuxEngineModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val engine by lazy { EngineFiles(context) }
  private val saving by lazy { Saving(context) }
  private val copied by lazy { Copied(context) }
  private val installer by lazy { Installer(context) { sendEvent("onInstallProblem", mapOf("problem" to it)) } }
  private val programs by lazy {
    Programs(
      engine,
      { id, source, lines -> sendEvent("onOutput", mapOf("id" to id, "source" to source, "lines" to lines)) },
      { id, code -> sendEvent("onExit", mapOf("id" to id, "code" to code)) },
    )
  }
  private val connections by lazy { Connections(context) { sendEvent("onConnection", mapOf("connection" to it)) } }
  private var picking: Promise? = null

  private suspend fun <T> inBackground(work: () -> T): T = withContext(Dispatchers.IO) { work() }

  override fun definition() = ModuleDefinition {
    Name("GrabmuxEngine")
    Events(
      "onOutput", "onExit", "onCancelWork", "onWorkTimeOver", "onOpened", "onDownloadBytes", "onInstallProblem",
      "onConnection",
    )

    OnCreate {
      WorkService.onCancel = { sendEvent("onCancelWork") }
      WorkService.onTimeOver = { sendEvent("onWorkTimeOver") }
    }

    // Programs
    AsyncFunction("prepare") Coroutine { repair: Boolean -> inBackground { engine.prepare(repair) } }
    AsyncFunction("start") Coroutine { id: Int, program: String, args: List<String>, folder: String? ->
      inBackground { programs.start(id, program, args, folder) }
    }
    AsyncFunction("stop") Coroutine { id: Int -> inBackground { programs.stop(id) } }
    AsyncFunction("listPrograms") Coroutine { -> inBackground { programs.list() } }

    // Files in the app's own folders
    Function("folders") {
      mapOf(
        "files" to context.filesDir.path,
        "cache" to context.cacheDir.path,
        "work" to (context.getExternalFilesDir(null) ?: context.filesDir).path,
      )
    }
    Function("newId") { UUID.randomUUID().toString() }
    AsyncFunction("stat") Coroutine { path: String -> inBackground { Files.stat(path) } }
    AsyncFunction("list") Coroutine { path: String -> inBackground { Files.list(path) } }
    AsyncFunction("readText") Coroutine { path: String -> inBackground { Files.readText(path) } }
    AsyncFunction("writeText") Coroutine { path: String, text: String, append: Boolean ->
      inBackground { Files.writeText(path, text, append) }
    }
    AsyncFunction("readBytes") Coroutine { path: String -> inBackground { Files.readBytes(path) } }
    AsyncFunction("writeBytes") Coroutine { path: String, base64: String ->
      inBackground { Files.writeBytes(path, base64) }
    }
    AsyncFunction("makeFolder") Coroutine { path: String -> inBackground { Files.makeFolder(path) } }
    AsyncFunction("move") Coroutine { from: String, to: String -> inBackground { Files.move(from, to) } }
    AsyncFunction("copy") Coroutine { from: String, to: String -> inBackground { Files.copy(from, to) } }
    AsyncFunction("remove") Coroutine { path: String -> inBackground { Files.remove(path) } }
    AsyncFunction("cut") Coroutine { path: String, bytes: Double ->
      inBackground { Files.cut(path, bytes.toLong()) }
    }
    AsyncFunction("freeBytes") Coroutine { path: String -> inBackground { Files.freeBytes(path) } }
    AsyncFunction("sha256") Coroutine { path: String -> inBackground { Files.sha256(path) } }
    AsyncFunction("endOfData") Coroutine { path: String -> inBackground { Files.endOfData(path) } }
    AsyncFunction("readAsset") Coroutine { name: String ->
      inBackground { context.assets.open(name).use { it.readBytes().decodeToString() } }
    }
    AsyncFunction("copyAsset") Coroutine { name: String, target: String ->
      inBackground {
        context.assets.open(name).use { source -> File(target).outputStream().use { source.copyTo(it) } }
        Unit
      }
    }

    // The optional sign-in, encrypted
    AsyncFunction("writeSecret") Coroutine { path: String, text: String ->
      inBackground { File(path).writeBytes(Secrets.encrypt(text)) }
    }
    AsyncFunction("readSecret") Coroutine { path: String ->
      inBackground { Secrets.decrypt(File(path).readBytes()) }
    }

    // Finished videos
    AsyncFunction("saveVideo") Coroutine { source: String, tree: String?, name: String, type: String ->
      inBackground {
        if (tree == null) saving.toDownloads(File(source), name, type)
        else saving.toFolder(File(source), tree, name, type)
      }
    }
    AsyncFunction("savedBytes") Coroutine { uri: String -> inBackground { saving.bytes(uri) } }
    AsyncFunction("describeFolder") Coroutine { tree: String -> inBackground { saving.folder(tree) } }
    AsyncFunction("openVideo") { uri: String, type: String -> saving.open(uri, type) }.runOnQueue(Queues.MAIN)
    AsyncFunction("shareVideo") { uri: String, type: String -> saving.share(uri, type) }.runOnQueue(Queues.MAIN)
    AsyncFunction("showFolder") { tree: String? -> saving.showFolder(tree) }.runOnQueue(Queues.MAIN)

    // Android's own pickers. Null when the user goes back without choosing.
    AsyncFunction("pickFolder") { promise: Promise ->
      pick(promise, PICK_FOLDER, Intent(Intent.ACTION_OPEN_DOCUMENT_TREE))
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("pickFile") { promise: Promise ->
      pick(
        promise,
        PICK_FILE,
        Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"),
      )
    }.runOnQueue(Queues.MAIN)
    OnActivityResult { _, answer ->
      val uri = answer.data?.data.takeIf { answer.resultCode == Activity.RESULT_OK }
      when (answer.requestCode) {
        PICK_FOLDER -> finishPicking { uri?.let { saving.keep(it) } }
        PICK_FILE -> finishPicking { uri?.let(::copyPicked) }
      }
    }

    // Work that goes on behind other apps
    AsyncFunction("startWork") { title: String, text: String, percent: Double?, cancel: String? ->
      WorkService.start(context, title, text, percent, cancel)
      // Otherwise the timers of React Native stand still while the app is not in front.
      HeadlessJsTaskContext.getInstance(context as ReactContext)
        .startTask(HeadlessJsTaskConfig("GrabmuxWork", Arguments.createMap(), 0, true))
      Unit
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("updateWork") { title: String, text: String, percent: Double?, cancel: String? ->
      WorkService.update(context, title, text, percent, cancel)
    }
    AsyncFunction("endWork") { WorkService.stop(context) }
    AsyncFunction("notify") { title: String, body: String, page: String ->
      Notices.show(context, title, body, page)
    }

    // Whether the connection costs data, only while the user wants downloads to wait
    AsyncFunction("watchConnection") { isWanted: Boolean -> connections.watch(isWanted) }.runOnQueue(Queues.MAIN)

    // What opened the app: a tap on a notification, or a link from another app
    AsyncFunction("readNewCopy") { copied.readNew() }.runOnQueue(Queues.MAIN)
    AsyncFunction("takeOpened") { appContext.currentActivity?.intent?.let(::readOpened) }
    OnNewIntent { intent -> readOpened(intent)?.let { sendEvent("onOpened", it) } }

    // Android's own Back, Home and Recent buttons. It does not colour them for the page behind them.
    AsyncFunction("setButtonsForDark") { isDark: Boolean ->
      appContext.currentActivity?.window?.let { window ->
        WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightNavigationBars = !isDark
      }
      Unit
    }.runOnQueue(Queues.MAIN)

    // New versions
    AsyncFunction("download") Coroutine { address: String, target: String, maxBytes: Double ->
      inBackground {
        var reported = 0L
        Web.download(address, File(target), maxBytes.toLong()) { bytes ->
          val now = System.currentTimeMillis()
          if (now - reported >= REPORT_EVERY_MS) {
            reported = now
            sendEvent("onDownloadBytes", mapOf("target" to target, "bytes" to bytes.toDouble()))
          }
        }
      }
    }
    AsyncFunction("install") Coroutine { file: String -> inBackground { installer.install(File(file)) } }

    OnDestroy {
      programs.stopAll()
      connections.watch(false)
      WorkService.stop(context)
    }
  }

  private fun pick(promise: Promise, code: Int, intent: Intent) {
    picking?.resolve(null)
    picking = promise
    try {
      appContext.throwingActivity.startActivityForResult(intent, code)
    } catch (error: Exception) {
      picking = null
      promise.reject(CodedException("This phone has no app for choosing files", error))
    }
  }

  private fun finishPicking(read: () -> String?) {
    val promise = picking ?: return
    picking = null
    try {
      promise.resolve(read())
    } catch (error: Exception) {
      promise.reject(CodedException(error.message ?: "The choice could not be read", error))
    }
  }

  /** A copy that the app deletes after reading. The size is limited, because any file can be chosen. */
  private fun copyPicked(uri: Uri): String {
    val target = File(context.cacheDir, "picked-${UUID.randomUUID()}")
    val source = context.contentResolver.openInputStream(uri) ?: throw IOException("The file could not be opened")
    source.use { input ->
      target.outputStream().use { output ->
        val buffer = ByteArray(64 * 1024)
        var bytes = 0
        while (bytes <= MAX_PICKED_BYTES) {
          val read = input.read(buffer)
          if (read < 0) break
          output.write(buffer, 0, read)
          bytes += read
        }
      }
    }
    return target.path
  }

  /** Each one is answered only once, also if Android shows the same start again. */
  private fun readOpened(intent: Intent): Map<String, String>? {
    if (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return null
    val text = when (intent.action) {
      Intent.ACTION_SEND -> intent.getStringExtra(Intent.EXTRA_TEXT)
      Intent.ACTION_VIEW -> intent.dataString
      else -> null
    }
    val page = intent.getStringExtra(Notices.PAGE)
    intent.removeExtra(Intent.EXTRA_TEXT)
    intent.removeExtra(Notices.PAGE)
    intent.data = null
    val opened = mutableMapOf<String, String>()
    text?.let { opened["text"] = it.take(MAX_TEXT) }
    page?.let { opened["page"] = it }
    return opened.ifEmpty { null }
  }

  private companion object {
    const val PICK_FOLDER = 7301
    const val PICK_FILE = 7302
    const val MAX_PICKED_BYTES = 2 * 1024 * 1024
    const val MAX_TEXT = 4000
    const val REPORT_EVERY_MS = 300
  }
}
