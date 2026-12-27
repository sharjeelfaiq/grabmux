package app.grabmux.engine

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioManager

/** Tells that headphones were pulled out or switched off, before the loudspeaker takes over. */
internal class Headphones(private val context: Context, private val tell: () -> Unit) {
  private var receiver: BroadcastReceiver? = null

  fun watch(isWanted: Boolean) {
    receiver?.let(context::unregisterReceiver)
    receiver = null
    if (!isWanted) return
    receiver = object : BroadcastReceiver() {
      override fun onReceive(context: Context, intent: Intent) = tell()
    }.also { context.registerReceiver(it, IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY)) }
  }
}
