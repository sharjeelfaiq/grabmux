package app.grabmux.engine

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.view.animation.LinearInterpolator
import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Moves a number to its end with the springs of docs/design, and begins with a speed of its own, like that of a finger.
 * The sum is the one of Animated.spring in React Native.
 *
 * It stops when it reaches its end for the first time. The calm spring would go 0.2 % past it, which nobody sees, and a
 * page would only be waited for longer.
 */
class Spring(private val each: (Float) -> Unit) {
  /** The part of the friction that would stop all swinging. */
  var damping = 1f
  /** Zero is no spring: it is at its end at once. */
  var stiffness = 0f
  private var running: Animator? = null
  val isMoving get() = running != null

  /** With so much in a second at the beginning. */
  fun start(from: Float, to: Float, speed: Float, end: () -> Unit) {
    stop()
    if (stiffness <= 0 || from == to) return arrive(to, end)
    val swing = sqrt(stiffness)
    val slowing = damping * swing
    val turning = swing * sqrt(1 - damping * damping)
    val gap = from - to
    val push = (speed + slowing * gap) / turning
    // Where "gap * cos + push * sin" is zero for the first time.
    val seconds = (atan2(push, gap) + PI / 2).mod(PI).toFloat() / turning
    running = ValueAnimator.ofFloat(0f, seconds).apply {
      duration = (seconds * 1000).toLong()
      interpolator = LinearInterpolator()
      addUpdateListener {
        val time = it.animatedValue as Float
        val swung = gap * cos(turning * time) + push * sin(turning * time)
        if (time < seconds) each(to + exp(-slowing * time) * swung)
      }
      addListener(object : AnimatorListenerAdapter() {
        override fun onAnimationEnd(animation: Animator) = arrive(to, end)
      })
      start()
    }
  }

  /** It stays where it is. */
  fun stop() {
    running?.removeAllListeners()
    running?.cancel()
    running = null
  }

  private fun arrive(to: Float, end: () -> Unit) {
    running = null
    each(to)
    end()
  }
}
