package app.grabmux.engine

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Parcelable
import androidx.core.view.WindowCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.jstasks.HeadlessJsTaskContext
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.util.UUID
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** What React Native cannot do by itself: start programs, work with files, and talk to Android. */
class GrabmuxEngineModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val engine by lazy { EngineFiles(context) }
  private val saving by lazy { Saving(context).apply { deleteUnfinished() } }
  private val savedFiles by lazy { SavedFiles(context, saving) }
  private val statuses by lazy { Statuses(context) }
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
  private val headphones by lazy { Headphones(context) { sendEvent("onHeadphonesOut") } }
  private val wallpaper by lazy { WallpaperWatch(context) { sendEvent("onWallpaper") } }
  private val picking by lazy { Picking(context) }

  private suspend fun <T> inBackground(work: () -> T): T = withContext(Dispatchers.IO) { work() }

  override fun definition() = ModuleDefinition {
    Name("GrabmuxEngine")
    Events(
      "onOutput", "onExit", "onCancelWork", "onPauseWork", "onWorkTimeOver", "onOpened", "onDownloadBytes", "onInstallProblem",
      "onConnection", "onAlarm", "onReminder", "onHeadphonesOut", "onShortcut", "onWallpaper",
    )

    View(SteadySwipe::class) {}

    View(ChangingShape::class) {
      Prop("shapes") { view: ChangingShape, shapes: List<List<Float>> -> view.shapes = shapes }
      Prop("colour") { view: ChangingShape, colour: String -> view.setColour(colour) }
      Prop("isStill") { view: ChangingShape, isStill: Boolean -> view.isStill = isStill }
    }

    View(SwipeAway::class) {
      Events("onAway", "onPull")
      Prop("tellsPull") { view: SwipeAway, tells: Boolean -> view.tellsPull = tells }
      Prop("isOn") { view: SwipeAway, isOn: Boolean -> view.isOn = isOn }
      Prop("isClear") { view: SwipeAway, isClear: Boolean -> view.isClear = isClear }
      Prop("isDown") { view: SwipeAway, isDown: Boolean -> view.isDown = isDown }
      Prop("rises") { view: SwipeAway, rises: Boolean -> view.rises = rises }
      Prop("round") { view: SwipeAway, round: Int -> view.setRound(round) }
      Prop("damping") { view: SwipeAway, damping: Float -> view.spring.damping = damping }
      Prop("stiffness") { view: SwipeAway, stiffness: Float -> view.spring.stiffness = stiffness }
      Prop("far") { view: SwipeAway, far: Float -> view.far = far }
      Prop("fast") { view: SwipeAway, fast: Float -> view.fast = fast }
    }

    OnCreate {
      Crashes.watch(context)
      WorkService.onCancel = { sendEvent("onCancelWork") }
      WorkService.onPause = { sendEvent("onPauseWork") }
      WorkService.onTimeOver = { sendEvent("onWorkTimeOver") }
      QueueAlarm.onAlarm = { mayStart -> sendEvent("onAlarm", mapOf("mayStart" to mayStart)) }
      QueueAlarm.onReminder = { sendEvent("onReminder") }
      Shortcuts.onPress = { sendEvent("onShortcut") }
      wallpaper.start()
    }

    // Work that began behind another app could not be handed over then.
    OnActivityEntersForeground { if (WorkService.isWanted) TransferJob.offer(context) }

    // Programs
    AsyncFunction("prepare") Coroutine { repair: Boolean -> inBackground { engine.prepare(repair) } }
    AsyncFunction("start") Coroutine { id: Int, program: String, args: List<String>, folder: String?, extra: Map<String, String>, input: String? ->
      inBackground { programs.start(id, program, args, folder, extra, input?.let(savedFiles::open)) }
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
    // The database is opened before anything can wait.
    Function("sizeNow") { path: String -> File(path).takeIf { it.isFile }?.length()?.toDouble() }
    Function("freeNow") { path: String -> Files.freeBytes(path) }
    Function("moveNow") { from: String, to: String -> Files.move(from, to) }
    Function("copyNow") { from: String, to: String -> Files.copy(from, to) }
    Function("removeNow") { path: String -> if (File(path).exists()) Files.remove(path) }
    AsyncFunction("remove") Coroutine { path: String -> inBackground { Files.remove(path) } }
    AsyncFunction("cut") Coroutine { path: String, bytes: Double ->
      inBackground { Files.cut(path, bytes.toLong()) }
    }
    AsyncFunction("freeBytes") Coroutine { path: String -> inBackground { Files.freeBytes(path) } }
    AsyncFunction("sha256") Coroutine { path: String -> inBackground { Files.sha256(path) } }
    AsyncFunction("sha256OfText") { text: String -> Files.sha256OfText(text) }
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
    AsyncFunction("saveVideo") Coroutine { source: String, tree: String?, inside: String?, name: String, type: String ->
      inBackground { save({ File(source).inputStream() }, tree, inside, name, type) }
    }
    AsyncFunction("setFileDate") Coroutine { uri: String, date: Double -> inBackground { saving.setDate(uri, date) } }
    AsyncFunction("takeBack") Coroutine { uri: String -> inBackground { saving.takeBack(uri) } }
    AsyncFunction("savedBytes") Coroutine { uri: String -> inBackground { saving.bytes(uri) } }
    AsyncFunction("ownDownloads") Coroutine { -> inBackground { savedFiles.own() } }
    AsyncFunction("savedSizes") Coroutine { uris: List<String> -> inBackground { savedFiles.sizes(uris) } }
    AsyncFunction("deleteSaved") Coroutine { uri: String, savedAt: Double ->
      inBackground { savedFiles.delete(uri, savedAt) }
    }
    AsyncFunction("renameSaved") Coroutine { uri: String, savedAt: Double, name: String ->
      inBackground { savedFiles.rename(uri, savedAt, name) }
    }
    AsyncFunction("savedBeside") Coroutine { uri: String, start: String ->
      inBackground { savedFiles.beside(uri, start) }
    }
    AsyncFunction("readSaved") Coroutine { uri: String, savedAt: Double, most: Int ->
      inBackground { if (savedFiles.isOurs(uri, savedAt)) picking.text(Uri.parse(uri), most)["text"] else null }
    }
    AsyncFunction("describeFolder") Coroutine { tree: String -> inBackground { saving.folder(tree) } }
    AsyncFunction("openVideo") { uri: String, type: String -> saving.open(uri, type) }.runOnQueue(Queues.MAIN)
    AsyncFunction("shareFiles") { uris: List<String>, type: String -> saving.share(uris.map(Uri::parse), type) }.runOnQueue(Queues.MAIN)
    AsyncFunction("showFolder") { tree: String? -> saving.showFolder(tree) }.runOnQueue(Queues.MAIN)

    // The statuses that WhatsApp keeps on the phone
    AsyncFunction("statusApps") Coroutine { -> inBackground { statuses.installed() } }
    AsyncFunction("listStatuses") Coroutine { app: String -> inBackground { statuses.list(app) } }
    AsyncFunction("statusPicture") Coroutine { uri: String -> inBackground { statuses.picture(uri) } }
    AsyncFunction("saveStatus") Coroutine { uri: String, tree: String?, name: String, type: String ->
      inBackground {
        save({ statuses.open(uri) }, tree, null, name, type)
      }
    }

    // Android's own pickers. Null when the user goes back without choosing.
    AsyncFunction("pickFolder") { promise: Promise ->
      picking.ask(appContext.throwingActivity, Picking.FOLDER, promise, saving::keep)
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("pickFile") { promise: Promise ->
      picking.ask(appContext.throwingActivity, Picking.FILE, promise, picking::chosen)
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("pickText") { most: Int, promise: Promise ->
      picking.ask(appContext.throwingActivity, Picking.FILE, promise) { picking.text(it, most) }
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("readShared") Coroutine { address: String, most: Int ->
      inBackground { picking.shared(address, most) }
    }
    AsyncFunction("saveText") { name: String, text: String, promise: Promise ->
      picking.ask(appContext.throwingActivity, Picking.newFile(name), promise) { picking.write(it, text) }
    }.runOnQueue(Queues.MAIN)
    // False for a folder of something else.
    AsyncFunction("pickStatusFolder") { app: String, promise: Promise ->
      picking.ask(appContext.throwingActivity, statuses.picker(app), promise) { statuses.keep(app, it) }
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("pickTime") { name: String, time: String, promise: Promise ->
      Clock.ask(appContext.throwingActivity, name, time, promise)
    }.runOnQueue(Queues.MAIN)
    Function("wallpaperTones") { Wallpaper.tones(context) }
    Function("has24Hours") { Clock.has24Hours(context) }
    OnActivityResult { _, answer -> picking.answer(answer.requestCode, answer.resultCode, answer.data) }

    // Work that goes on behind other apps. All on one thread, or the first words could arrive after the next ones.
    AsyncFunction("startWork") { facts: WorkFacts ->
      QueueAlarm.isOpening = false
      WorkService.start(context, facts)
      // Otherwise the timers of React Native stand still while the app is not in front.
      HeadlessJsTaskContext.getInstance(context as ReactContext)
        .startTask(HeadlessJsTaskConfig("GrabmuxWork", Arguments.createMap(), 0, true))
      Unit
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("updateWork") { facts: WorkFacts -> WorkService.update(context, facts) }.runOnQueue(Queues.MAIN)
    AsyncFunction("showWorkPicture") { picture: String? -> WorkService.showPicture(picture) }
    AsyncFunction("endWork") {
      QueueAlarm.isOpening = false
      WorkService.stop(context)
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("setAlarm") { at: Double?, title: String, reminder: String, body: String, sound: String? ->
      QueueAlarm.set(context, at, title, reminder, body, sound)
    }
    AsyncFunction("setReminder") { at: Double?, title: String, body: String, sound: String? ->
      QueueAlarm.setReminder(context, at, title, body, sound)
    }
    AsyncFunction("showWaiting") { text: String? -> Notices.showWaiting(context, text) }
    Function("isWoken") { QueueAlarm.isOpening }
    AsyncFunction("lastEnd") Coroutine { -> inBackground { LastEnd.read(context) } }
    AsyncFunction("canStartOnTime") { QueueAlarm.canBeExact(context) }
    AsyncFunction("askToStartOnTime") { QueueAlarm.askForExact(context) }.runOnQueue(Queues.MAIN)
    AsyncFunction("notify") { title: String, body: String, page: String, sound: String?, video: NoticeVideo? ->
      Notices.show(context, title, body, page, sound, video)
    }
    AsyncFunction("playSound") { sound: String, choice: String? -> Sounds.play(context, sound, choice) }
    AsyncFunction("lookAtSounds") { Sounds.look(context) }
    AsyncFunction("applySound") { choice: String, isPressed: Boolean -> Sounds.apply(context, choice, isPressed) }
    AsyncFunction("signState") { StatusBar.state(context) }
    AsyncFunction("openSignSettings") { StatusBar.openSettings(context) }.runOnQueue(Queues.MAIN)
    AsyncFunction("openNoticeSettings") { Notices.openSettings(context) }.runOnQueue(Queues.MAIN)

    // Whether the connection costs data, only while the user wants downloads to wait
    AsyncFunction("watchConnection") { isWanted: Boolean -> connections.watch(isWanted) }.runOnQueue(Queues.MAIN)

    // Only while a saved video is watched
    AsyncFunction("watchHeadphones") { isWanted: Boolean -> headphones.watch(isWanted) }.runOnQueue(Queues.MAIN)

    // The proxy and IPv4 that the user chose
    AsyncFunction("setConnection") Coroutine {
        mode: String, host: String, port: Int, user: String, password: String, onlyIPv4: Boolean ->
      inBackground { Internet.use(Internet.Way(mode, host, port, user, password, onlyIPv4)) }
    }
    AsyncFunction("systemProxy") Coroutine { -> inBackground { Internet.systemProxy() } }
    AsyncFunction("reach") Coroutine { address: String -> inBackground { Internet.reach(address) } }

    // What opened the app: a tap on a notification, or a link from another app
    AsyncFunction("readNewCopy") { copied.readNew() }.runOnQueue(Queues.MAIN)
    // Android calls a new screen the current one on this thread.
    AsyncFunction("takeOpened") { appContext.currentActivity?.intent?.let(::readOpened) }.runOnQueue(Queues.MAIN)
    OnNewIntent { intent -> readOpened(intent)?.let { sendEvent("onOpened", it) } }

    // The panel above an app that shares a link
    Function("isSharing") { ShareActivity.isOpen }
    Function("wantSharePanel") { isWanted: Boolean -> ShareEntry.wantPanel(context, isWanted) }
    AsyncFunction("shareReady") { order: Int, promise: Promise ->
      ShareActivity.ready(order) { promise.resolve(it) }
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("shareShown") { ShareActivity.shown() }.runOnQueue(Queues.MAIN)
    AsyncFunction("closeShare") { order: Int -> ShareActivity.close(order) }.runOnQueue(Queues.MAIN)
    AsyncFunction("openFromShare") { text: String?, promise: Promise ->
      ShareActivity.goOn(context, text) { promise.resolve(null) }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("showShortcuts") { words: Map<String, String> -> Shortcuts.show(context, words) }
    AsyncFunction("takeShortcut") { Shortcuts.take() }.runOnQueue(Queues.MAIN)
    // Only then does Android let the app read what was copied.
    AsyncFunction("hasFocus") { appContext.currentActivity?.hasWindowFocus() == true }.runOnQueue(Queues.MAIN)

    Function("feel") { moment: String ->
      appContext.currentActivity?.run {
        runOnUiThread { Feeling.of(moment, window.decorView) }
      }
      Unit
    }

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
      headphones.watch(false)
      WorkService.stop(context)
      QueueAlarm.onAlarm = null
      QueueAlarm.onReminder = null
      Shortcuts.onPress = null
      wallpaper.stop()
    }
  }

  /** Without a folder, the file goes to Downloads. */
  private fun save(
    source: () -> InputStream,
    tree: String?,
    inside: String?,
    name: String,
    type: String,
  ): Map<String, String> =
    if (tree == null) saving.toDownloads(source, inside, name, type)
    else saving.toFolder(source, tree, inside, name, type)

  /** Each one is answered only once, also if Android shows the same start again. */
  private fun readOpened(intent: Intent): Map<String, String>? {
    if (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return null
    val text = when (intent.action) {
      Intent.ACTION_SEND -> intent.getStringExtra(Intent.EXTRA_TEXT)
      Intent.ACTION_VIEW -> intent.dataString
      else -> null
    }
    val page = intent.getStringExtra(Notices.PAGE)
    // Some apps send the text of a file too, and then the file says more.
    val file = intent.takeIf { it.action == Intent.ACTION_SEND }?.getParcelableExtra<Parcelable>(Intent.EXTRA_STREAM) as? Uri
    intent.removeExtra(Intent.EXTRA_TEXT)
    intent.removeExtra(Intent.EXTRA_STREAM)
    intent.removeExtra(Notices.PAGE)
    intent.data = null
    val opened = mutableMapOf<String, String>()
    text?.let { opened["text"] = it.take(MAX_TEXT) }
    page?.let { opened["page"] = it }
    file?.let { opened["file"] = it.toString() }
    return opened.ifEmpty { null }
  }

  private companion object {
    const val MAX_TEXT = 4000
    const val REPORT_EVERY_MS = 300
  }
}
