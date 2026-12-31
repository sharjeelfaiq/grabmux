package app.grabmux.button

import android.content.Context

/** What the user has chosen for the button. It stands apart from the settings of Grabmux, so that it goes with this part. */
internal class Wishes(context: Context) {
  private val kept = context.getSharedPreferences("button", Context.MODE_PRIVATE)

  /** The apps over which it stands. At first there are none. */
  var picked: Set<String>
    get() = kept.getStringSet(PICKED, null).orEmpty().toSet()
    set(apps) = kept.edit().putStringSet(PICKED, apps).apply()

  /** How far it is from the left and from the top, each between 0 and 1, so that it holds on a turned phone too. */
  var place: Pair<Float, Float>
    get() = kept.getFloat(ACROSS, 1f) to kept.getFloat(DOWN, 0.4f)
    set(value) = kept.edit().putFloat(ACROSS, value.first).putFloat(DOWN, value.second).apply()

  private companion object {
    const val PICKED = "picked"
    const val ACROSS = "across"
    const val DOWN = "down"
  }
}
