package app.grabmux.engine

import android.app.Activity
import android.graphics.Typeface
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.widget.TextView

/**
 * Stands where the panel will be while the app itself starts, which takes a moment after it was closed. Somebody who
 * shares a link sees at once that Grabmux has it. If the app is quicker, nobody sees this.
 */
internal class ShareCover(activity: Activity, onClose: () -> Unit) {
  private val view: View = LayoutInflater.from(activity).inflate(R.layout.grabmux_share_cover, null)
  private val show = Runnable { view.animate().alpha(1f).setDuration(FADE_MS) }

  init {
    view.alpha = 0f
    view.setOnClickListener { onClose() }
    view.findViewById<TextView>(R.id.grabmux_share_words).typeface =
      runCatching { Typeface.createFromAsset(activity.assets, "fonts/GoogleSans-SemiBold.ttf") }
        .getOrDefault(Typeface.DEFAULT_BOLD)
    activity.addContentView(view, ViewGroup.LayoutParams(MATCH_PARENT, MATCH_PARENT))
    view.postDelayed(show, LATE_MS)
  }

  /** The panel comes up over it. */
  fun leave() {
    view.removeCallbacks(show)
    view.isClickable = false
    view.animate().alpha(0f).setDuration(FADE_MS).withEndAction(::end)
  }

  fun end() {
    view.removeCallbacks(show)
    (view.parent as? ViewGroup)?.removeView(view)
  }

  private companion object {
    /** An app that is open already is quicker than this. */
    const val LATE_MS = 250L
    const val FADE_MS = 150L
  }
}
