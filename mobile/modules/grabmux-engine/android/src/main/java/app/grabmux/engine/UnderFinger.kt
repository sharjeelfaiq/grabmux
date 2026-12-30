package app.grabmux.engine

import android.graphics.Rect
import android.view.View
import android.view.ViewGroup
import android.widget.EditText
import android.widget.TextView
import androidx.core.view.children
import com.facebook.react.R

/** The nativeID of a view that goes along with a finger to both sides, like the line of the player. */
private const val OWN_SWIPES = "own-swipes"

/**
 * Whether something at this place of the window moves by itself when a finger goes down, or to a side, or has words that
 * were marked.
 */
internal fun View.holdsFinger(x: Int, y: Int, isDown: Boolean): Boolean {
  val area = Rect()
  if (visibility != View.VISIBLE || !getGlobalVisibleRect(area) || !area.contains(x, y)) return false
  if (this is TextView && hasSelection()) return true
  if (!isDown && getTag(R.id.view_tag_native_id) == OWN_SWIPES) return true
  // A plain text can be a little wider than its place, and does not move for it.
  val canMove = this !is TextView || this is EditText
  val moves = if (isDown) canScrollVertically(-1) else canScrollHorizontally(1) || canScrollHorizontally(-1)
  if (canMove && moves) return true
  return this is ViewGroup && children.any { it.holdsFinger(x, y, isDown) }
}
