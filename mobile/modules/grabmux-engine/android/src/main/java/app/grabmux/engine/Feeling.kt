package app.grabmux.engine

import android.os.Build
import android.view.HapticFeedbackConstants
import android.view.View

/**
 * One light tap that the hand feels. Android gives it itself, so it needs no permission, and whoever has switched off
 * the feedback for touches in the settings of the phone feels nothing.
 */
object Feeling {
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
}
