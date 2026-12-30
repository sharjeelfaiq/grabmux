package app.grabmux.engine

import android.content.Context
import android.view.MotionEvent
import android.view.ViewConfiguration
import android.view.ViewGroup
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.abs
import kotlin.math.max

/**
 * Around the one view that is swiped sideways. That view looks only at how far a finger went aside, so a quick
 * scroll that is a little slanted would move it. Here a finger that went further along keeps it still.
 */
class SteadySwipe(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val slop = ViewConfiguration.get(context).scaledTouchSlop
  private var startX = 0f
  private var startY = 0f
  private var isDecided = false

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        startX = event.x
        startY = event.y
        isDecided = false
      }
      MotionEvent.ACTION_MOVE -> if (!isDecided) decide(abs(event.x - startX), abs(event.y - startY))
    }
    return super.dispatchTouchEvent(event)
  }

  private fun decide(aside: Float, along: Float) {
    if (max(aside, along) <= slop) return
    isDecided = true
    // It counts until the finger is lifted.
    if (along > aside) (getChildAt(0) as? ViewGroup)?.requestDisallowInterceptTouchEvent(true)
  }
}
