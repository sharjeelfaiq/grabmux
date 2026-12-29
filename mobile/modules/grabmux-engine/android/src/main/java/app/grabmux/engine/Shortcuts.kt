package app.grabmux.engine

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.graphics.drawable.Icon
import android.os.Bundle

/** The lines that Android shows while the user holds the icon of the app. */
internal object Shortcuts {
  /** In the order in which they are shown. There are no others. */
  private val PICTURES = linkedMapOf(
    "paste" to R.drawable.grabmux_paste,
    "statuses" to R.drawable.grabmux_statuses,
    "downloading" to R.drawable.grabmux_downloading,
  )
  /** The buttons of the notices about one video, with the number that it has in the list of the app. */
  private val BUTTONS = Regex("(watch|again) \\d+")
  private var pressed: String? = null
  var onPress: (() -> Unit)? = null

  /** The words are those of the app. A line that was dragged to the home screen gets them too. */
  fun show(context: Context, words: Map<String, String>) {
    val lines = PICTURES.entries.mapIndexed { place, (name, picture) ->
      ShortcutInfo.Builder(context, name)
        .setShortLabel(words.getValue(name))
        .setIcon(Icon.createWithResource(context, picture))
        .setIntent(ShortcutActivity.intent(context, name))
        .setRank(place)
        .build()
    }
    context.getSystemService(ShortcutManager::class.java)?.setDynamicShortcuts(lines)
  }

  fun press(name: String?) {
    if (name == null || (name !in PICTURES && !BUTTONS.matches(name))) return
    pressed = name
    onPress?.invoke()
  }

  /** Each press is answered only once. */
  fun take(): String? = pressed.also { pressed = null }
}

/**
 * Notes which line or button was pressed, and brings the app to the front as a touch on its icon does. Other
 * apps cannot open it. If the app itself were opened with the name, Android would repeat the press whenever it
 * starts the app again that it had ended.
 */
class ShortcutActivity : Activity() {
  override fun onCreate(state: Bundle?) {
    super.onCreate(state)
    if (state == null) Shortcuts.press(intent.getStringExtra(NAME))
    intent.getStringExtra(NOTICE)?.let { Notices.remove(this, it) }
    packageManager.getLaunchIntentForPackage(packageName)
      ?.let { startActivity(it.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)) }
    finish()
  }

  internal companion object {
    private const val NAME = "app.grabmux.SHORTCUT"
    /** The notice that the button belongs to. */
    const val NOTICE = "app.grabmux.NOTICE"

    fun intent(context: Context, name: String): Intent =
      Intent(Intent.ACTION_VIEW).setClass(context, ShortcutActivity::class.java)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
        .putExtra(NAME, name)
  }
}
