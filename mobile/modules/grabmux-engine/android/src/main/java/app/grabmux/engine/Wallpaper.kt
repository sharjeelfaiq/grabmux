package app.grabmux.engine

import android.R.color
import android.content.ComponentCallbacks
import android.content.Context
import android.content.res.Configuration
import android.os.Build
import java.util.Locale

/** The colours that Android makes from the wallpaper since version 12. tones.ts explains the names. */
internal object Wallpaper {
  private val TONES = mapOf(
    "accent1_100" to color.system_accent1_100,
    "accent1_200" to color.system_accent1_200,
    "accent1_700" to color.system_accent1_700,
    "accent1_900" to color.system_accent1_900,
    "neutral1_10" to color.system_neutral1_10,
    "neutral1_50" to color.system_neutral1_50,
    "neutral1_100" to color.system_neutral1_100,
    "neutral1_700" to color.system_neutral1_700,
    "neutral1_800" to color.system_neutral1_800,
    "neutral1_900" to color.system_neutral1_900,
    "neutral2_100" to color.system_neutral2_100,
    "neutral2_200" to color.system_neutral2_200,
    "neutral2_400" to color.system_neutral2_400,
    "neutral2_500" to color.system_neutral2_500,
    "neutral2_600" to color.system_neutral2_600,
    "neutral2_700" to color.system_neutral2_700,
  )

  fun tones(context: Context): Map<String, String>? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return null
    return TONES.mapValues { (_, id) -> String.format(Locale.ROOT, "#%06x", context.getColor(id) and 0xFFFFFF) }
  }
}

/** Tells of new colours. Android sends every app another configuration then, also the one in front. */
internal class WallpaperWatch(private val context: Context, private val onNew: () -> Unit) : ComponentCallbacks {
  private var latest: Map<String, String>? = null

  fun start() {
    latest = Wallpaper.tones(context)
    context.applicationContext.registerComponentCallbacks(this)
  }

  fun stop() = context.applicationContext.unregisterComponentCallbacks(this)

  override fun onConfigurationChanged(newConfig: Configuration) {
    // It also comes when the phone is turned, for example.
    val now = Wallpaper.tones(context)
    if (now == latest) return
    latest = now
    onNew()
  }

  @Deprecated("Android asks for it")
  override fun onLowMemory() = Unit
}
