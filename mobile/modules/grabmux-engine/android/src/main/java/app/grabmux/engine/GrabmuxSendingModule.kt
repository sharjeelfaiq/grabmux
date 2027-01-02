package app.grabmux.engine

import android.os.Build
import android.view.WindowManager
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.jstasks.HeadlessJsTaskContext
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlin.concurrent.thread
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** Sending saved videos to a PC or another phone in the same home network, and getting some from there. */
class GrabmuxSendingModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val files by lazy { MovingFiles(context) }
  private val home by lazy { HomeNetwork(context) }
  private val link by lazy {
    DirectLink(context, ::isInView) { number -> sendEvent("onDirectLost", mapOf("number" to number)) }
  }
  private val sending by lazy { Sending(files) { host -> if (link.leadsTo(host)) null else home.leadingTo(host) } }

  /** Only while the user has sending open on the phone that shows the code. */
  @Volatile private var door: Door? = null

  private suspend fun <T> inBackground(work: () -> T): T = withContext(Dispatchers.IO) { work() }

  override fun definition() = ModuleDefinition {
    Name("GrabmuxSending")
    Events("onMoved", "onAsked", "onShut", "onAway", "onDirectLost", "onStopSending", "onServiceRefused")

    Function("name") { Build.MODEL }
    AsyncFunction("me") Coroutine { -> inBackground { SendKey.me() } }

    // The app may have ended while its network was still there.
    OnCreate {
      cleanLink()
      SendService.onStop = { sendEvent("onStopSending") }
      SendService.onRefusal = { sendEvent("onServiceRefused") }
    }

    // The side that calls
    AsyncFunction("call") Coroutine { host: String, port: Int, pin: String, name: String, text: String ->
      inBackground { sending.call(Pc(host, port, pin), name, text) }
    }
    AsyncFunction("get") Coroutine { host: String, port: Int, pin: String, path: String, file: String, from: Double, total: Double ->
      inBackground { sending.get(Pc(host, port, pin), path, file, from.toLong(), total.toLong(), hear(path)) }
    }
    AsyncFunction("put") Coroutine { host: String, port: Int, pin: String, path: String, file: String, from: Double, total: Double ->
      inBackground { sending.put(Pc(host, port, pin), path, file, from.toLong(), total.toLong(), hear(path)) }
    }
    AsyncFunction("sum") Coroutine { file: String -> inBackground { files.sum(file) } }
    AsyncFunction("stop") Coroutine { ->
      inBackground {
        sending.stop()
        files.forgetSums()
      }
    }

    // The side that listens. Each request comes as an event, and JavaScript answers it by its number.
    AsyncFunction("wifiHosts") Coroutine { -> inBackground { home.addresses() } }
    AsyncFunction("listen") Coroutine { hosts: List<String>, port: Int, limits: DoorLimits ->
      inBackground { openDoor(hosts, port, limits) }
    }
    AsyncFunction("moveDoor") Coroutine { from: String, to: String -> inBackground { moveDoor(from, to) } }
    AsyncFunction("readAsked") Coroutine { id: Int, most: Int, patienceMs: Int ->
      inBackground { asked(id).read(most, patienceMs) }
    }
    AsyncFunction("giveFile") Coroutine { id: Int, file: String, from: Double, total: Double ->
      inBackground { asked(id).give(file, from.toLong(), total.toLong(), hear("asked/$id")) }
    }
    AsyncFunction("takeFile") Coroutine { id: Int, file: String, from: Double, total: Double ->
      inBackground { asked(id).take(file, from.toLong(), total.toLong(), hear("asked/$id")) }
    }
    AsyncFunction("reply") Coroutine { id: Int, status: Int, text: String ->
      inBackground { asked(id).reply(status, text) }
    }
    AsyncFunction("cutAsked") Coroutine { id: Int -> inBackground { asked(id).line.cut() } }
    AsyncFunction("keepOpen") { isWanted: Boolean ->
      door?.isKept = isWanted
      Unit
    }
    AsyncFunction("stopListening") Coroutine { -> inBackground { closeDoor() } }
    OnActivityEntersForeground {
      tellIfShut()
      cleanLink()
    }

    // The network of its own that a phone makes, or joins
    Function("newNetwork") { DirectLink.newNetwork() }
    AsyncFunction("openDirect") Coroutine { number: Int, name: String, password: String, isFast: Boolean, patienceMs: Int ->
      inBackground { link.open(number, name, password, isFast, patienceMs) }
    }
    AsyncFunction("joinDirect") Coroutine { number: Int, name: String, password: String ->
      // A connection from before a break would only seem to be there.
      inBackground { link.join(number, name, password).also { sending.letGo() } }
    }
    AsyncFunction("closeDirect") Coroutine { number: Int -> inBackground { link.close(number) } }

    // Sending that goes on behind other apps. Both on one thread, or an end could come before its start.
    AsyncFunction("startService") {
      SendService.start(context)
      // Otherwise the timers of React Native stand still while the app is not in front.
      HeadlessJsTaskContext.getInstance(context as ReactContext)
        .startTask(HeadlessJsTaskConfig("GrabmuxSend", Arguments.createMap(), 0, true))
      Unit
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("endService") { SendService.stop(context) }.runOnQueue(Queues.MAIN)

    // Where the service does not run, Android stops the connection soon after the screen goes dark.
    AsyncFunction("keepScreenOn") { isOn: Boolean ->
      appContext.currentActivity?.window?.run {
        if (isOn) addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        else clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      }
      Unit
    }.runOnQueue(Queues.MAIN)

    OnDestroy {
      SendService.onStop = null
      SendService.onRefusal = null
      SendService.stop(context)
      closeDoor()
      sending.stop()
      thread(name = "grabmux-direct") { link.close(link.newest) }
    }
  }

  /** There is one at most. The one before has ended when the next one opens, so its port is free again. */
  @Synchronized
  private fun openDoor(hosts: List<String>, port: Int, limits: DoorLimits): Int {
    door?.close()
    val next = Door(limits, files, ::isInView, ::hasShut, { sendEvent("onAway") }) { call ->
      sendEvent(
        "onAsked",
        mapOf(
          "id" to call.id,
          "connection" to call.line.number,
          "device" to call.device,
          "method" to call.method,
          "url" to call.url,
          "length" to call.length.toDouble(),
        ),
      )
    }
    door = next
    try {
      return next.open(hosts, port)
    } catch (error: Exception) {
      closeDoor()
      throw error
    }
  }

  @Synchronized
  private fun moveDoor(from: String, to: String) = (door ?: throw LineException(null)).move(from, to)

  private fun cleanLink() {
    val link = link
    thread(name = "grabmux-direct") { link.clean() }
  }

  @Synchronized
  private fun closeDoor() {
    door?.close()
    door = null
    files.forgetSums()
  }

  /** A phone that was put away does not keep its network either, nor makes it again. */
  private fun hasShut(shut: Door) {
    // If JavaScript has closed the door meanwhile, it also ends the network, and a newer one may be under way.
    val network = synchronized(this) { if (door === shut) link.newest else null }
    if (network != null) link.close(network)
    tellIfShut()
  }

  /**
   * Whoever comes back gets a new code, because the old one leads nowhere any more. Asked at both ends: the door can close in
   * the same moment in which the user is back.
   */
  @Synchronized
  private fun tellIfShut() {
    if (door?.hasShut != true || !isInView()) return
    door = null
    sendEvent("onShut")
  }

  private fun asked(id: Int): DoorCall = door?.call(id) ?: throw LineException(null)

  /** A question of Android above the app only pauses it. With a dark screen or behind another app, it is stopped. */
  private fun isInView(): Boolean {
    // The app can be gone while its door still opens. Then this has to answer too, so that the door closes.
    val activity = runCatching { appContext.currentActivity }.getOrNull() as? LifecycleOwner ?: return false
    // The panel for a shared link shows no code.
    return activity !is ShareActivity && activity.lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)
  }

  /** Tells how much of the file there is, a few times each second. */
  private fun hear(path: String): (Long) -> Unit {
    var told = 0L
    return { bytes ->
      val now = System.currentTimeMillis()
      if (now - told >= TELL_EVERY_MS) {
        told = now
        sendEvent("onMoved", mapOf("path" to path, "bytes" to bytes.toDouble()))
      }
    }
  }

  private companion object {
    const val TELL_EVERY_MS = 250
  }
}
