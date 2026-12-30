package app.grabmux.engine

import android.os.Build
import android.view.HapticFeedbackConstants
import android.view.View

/**
 * One light tap that the hand feels. Android gives it itself, so it needs no permission, and whoever has switched off
 * the feedback for touches in the settings of the phone feels nothing.
 */
object Feeling {
  fun of(moment: String, view: View) = when (moment) {
    "hold" -> hold(view)
    "step" -> step(view)
    else -> pass(view)
  }

  /** A finger that was held has begun something. */
  fun hold(view: View) = view.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)

  /** From here on, letting go counts. */
  fun pass(view: View) = view.performHapticFeedback(
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      HapticFeedbackConstants.GESTURE_THRESHOLD_ACTIVATE
    } else {
      HapticFeedbackConstants.CONTEXT_CLICK
    },
  )

  /** One of many small steps, like a row that has made room. It is the weakest one, so many of them do not disturb. */
  fun step(view: View) = view.performHapticFeedback(
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      HapticFeedbackConstants.SEGMENT_FREQUENT_TICK
    } else {
      HapticFeedbackConstants.CLOCK_TICK
    },
  )
}
