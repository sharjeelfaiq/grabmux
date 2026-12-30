package app.grabmux.engine

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.os.SystemClock
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt

/** The times of Google's waiting sign: a new shape, and one turn. With each shape it turns a quarter more. */
private const val SHAPE_MS = 650f
private const val TURN_MS = 4666f
private const val QUARTER = 90f
/** Its spring, which goes a little past the new shape. */
private const val DAMPING = 0.6f
private const val STIFFNESS = 200f

/**
 * A shape that turns and becomes another one again and again, while Grabmux waits for an answer. The app tells it the
 * shapes. It draws itself for each picture of the screen, and only while it is in one.
 */
class ChangingShape(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  var shapes: List<List<Float>> = emptyList()
    set(value) {
      field = value
      invalidate()
    }
  var isStill = true
    set(value) {
      field = value
      invalidate()
    }
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val path = Path()
  private var start = 0L

  init {
    // A view that only holds others is not asked to draw.
    setWillNotDraw(false)
  }

  fun setColour(colour: String) {
    paint.color = Color.parseColor(colour)
    invalidate()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    if (shapes.isEmpty()) return
    val now = SystemClock.uptimeMillis()
    if (start == 0L) start = now
    draw(canvas, if (isStill) 0f else (now - start).toFloat())
    if (!isStill) postInvalidateOnAnimation()
  }

  /** What it looks like after so many milliseconds. */
  private fun draw(canvas: Canvas, time: Float) {
    val count = (time / SHAPE_MS).toInt()
    val way = springAt((time - count * SHAPE_MS) / 1000)
    // The first shape is there at once.
    val from = shapes[(count + shapes.size - 1) % shapes.size]
    val to = shapes[count % shapes.size]
    val part = if (count == 0) 1f else way
    val radius = min(width, height) / 2f
    val step = 2 * PI.toFloat() / to.size
    path.rewind()
    for (at in to.indices) {
      val far = (from[at] + (to[at] - from[at]) * part) * radius
      val x = far * sin(at * step)
      val y = -far * cos(at * step)
      if (at == 0) path.moveTo(x, y) else path.lineTo(x, y)
    }
    path.close()
    canvas.save()
    canvas.translate(width / 2f, height / 2f)
    canvas.rotate(time / TURN_MS * 360 + (count - 1 + part) * QUARTER)
    canvas.drawPath(path, paint)
    canvas.restore()
  }
}

/** Where the spring is after so many seconds, from 0 to 1. */
private fun springAt(seconds: Float): Float {
  val speed = sqrt(STIFFNESS)
  val swing = speed * sqrt(1 - DAMPING * DAMPING)
  val rest = DAMPING * speed / swing * sin(swing * seconds) + cos(swing * seconds)
  return 1 - exp(-DAMPING * speed * seconds) * rest
}
