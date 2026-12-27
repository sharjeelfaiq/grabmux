package app.grabmux.engine

import android.os.Build
import android.view.WindowManager
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** Sending saved videos to a PC in the same home network, and getting some from there. */
class GrabmuxSendingModule : Module() {
  private val sending by lazy {
    Sending(appContext.reactContext ?: throw Exceptions.ReactContextLost())
  }

  private suspend fun <T> inBackground(work: () -> T): T = withContext(Dispatchers.IO) { work() }

  override fun definition() = ModuleDefinition {
    Name("GrabmuxSending")
    Events("onMoved")

    Function("name") { Build.MODEL }
    AsyncFunction("me") Coroutine { -> inBackground { sending.me() } }
    AsyncFunction("call") Coroutine { host: String, port: Int, pin: String, name: String, text: String ->
      inBackground { sending.call(Pc(host, port, pin), name, text) }
    }
    AsyncFunction("get") Coroutine { host: String, port: Int, pin: String, path: String, file: String, from: Double, total: Double ->
      inBackground { sending.get(Pc(host, port, pin), path, file, from.toLong(), total.toLong(), hear(path)) }
    }
    AsyncFunction("put") Coroutine { host: String, port: Int, pin: String, path: String, file: String, from: Double, total: Double ->
      inBackground { sending.put(Pc(host, port, pin), path, file, from.toLong(), total.toLong(), hear(path)) }
    }
    AsyncFunction("sum") Coroutine { file: String -> inBackground { sending.sum(file) } }
    AsyncFunction("stop") Coroutine { -> inBackground { sending.stop() } }

    // Android stops the connection soon after the screen goes dark.
    AsyncFunction("keepScreenOn") { isOn: Boolean ->
      appContext.currentActivity?.window?.run {
        if (isOn) addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        else clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      }
      Unit
    }.runOnQueue(Queues.MAIN)

    OnDestroy { sending.stop() }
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
