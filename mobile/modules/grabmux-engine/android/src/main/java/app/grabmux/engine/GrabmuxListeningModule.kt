package app.grabmux.engine

import android.content.Intent
import android.util.Base64
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Plays saved sound, also with the screen off. */
class GrabmuxListeningModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("GrabmuxListening")
    Events("onSound", "onBroken", "onEnd")

    OnCreate { Listening.tell = { name, about -> sendEvent(name, about) } }
    OnDestroy { Listening.tell = null }
    OnActivityEntersForeground { Listening.isInFront = true }
    OnActivityEntersBackground { Listening.isInFront = false }

    AsyncFunction("open") { files: List<SoundFile>, at: Int, seconds: Double ->
      Listening.open(context, files, at, seconds)
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("arrange") { files: List<SoundFile> -> Listening.arrange(files) }.runOnQueue(Queues.MAIN)
    AsyncFunction("show") { at: Int -> Listening.show(at) }.runOnQueue(Queues.MAIN)
    AsyncFunction("play") { Listening.play() }.runOnQueue(Queues.MAIN)
    AsyncFunction("pause") {
      Listening.player?.pause()
      Unit
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("seek") { seconds: Double ->
      Listening.player?.seekTo((seconds * 1000).toLong())
      Unit
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("setSpeed") { speed: Float ->
      Listening.player?.setPlaybackSpeed(speed)
      Unit
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("setSleep") { minutes: Double?, atEnd: Boolean ->
      Listening.setSleep(minutes, atEnd)
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("setPicture") { key: String, picture: String ->
      Listening.setPicture(key, Base64.decode(picture, Base64.DEFAULT))
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("close") {
      Listening.end(Listening.player)
      context.stopService(Intent(context, ListenService::class.java))
      Unit
    }.runOnQueue(Queues.MAIN)
  }
}
